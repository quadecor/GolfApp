const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const rsvp = fs.readFileSync(path.join(__dirname, '..', 'rsvp.html'), 'utf8');

function publicForm({ closed = false, fail = false } = {}) {
    let submit;
    const writes = [];
    const elements = {
        requestForm: { addEventListener: (event, handler) => { submit = handler; } },
        requestName: { value: '  Marie  ' },
        requestStatus: { textContent: '' },
        requestSubmit: { disabled: false }
    };
    const context = vm.createContext({
        document: { getElementById: id => elements[id] },
        eventData: { date: '2026-12-10' },
        eventId: 'event1',
        isClosed: () => closed,
        t: { closedToast: 'closed', requestInvalid: 'invalid', requestSent: 'sent', requestError: 'error' },
        firebase: { database: { ServerValue: { TIMESTAMP: 'server-time' } } },
        database: {
            ref: ref => ({
                push: () => ({
                    set: async value => {
                        if (fail) throw new Error('Permission denied');
                        writes.push({ ref, value: JSON.parse(JSON.stringify(value)) });
                    }
                })
            })
        },
        console: { error() {} }
    });
    const source = rsvp.slice(rsvp.indexOf("        document.getElementById('requestForm').addEventListener"), rsvp.indexOf('        function render()'));
    vm.runInContext(source, context);
    return { elements, writes, submit: () => submit({ preventDefault() {} }) };
}

function organizer({ failSync = false, existing = null, duplicate = false } = {}) {
    const state = { player: existing, removed: false, synced: [], alerts: [], confirmed: 0 };
    const context = vm.createContext({
        translations: { fr: { requestDuplicate: 'duplicate', requestFailure: 'failed' } },
        currentLang: 'fr',
        window: { currentUserId: 'organizer' },
        processingPlayerRequests: new Set(),
        players: duplicate ? [{ name: 'MARIE' }] : [],
        playerKeys: duplicate ? { 0: 'existing' } : {},
        displayPlayerRequests() {},
        confirm: () => { state.confirmed++; return false; },
        alert: message => state.alerts.push(message),
        console: { error() {} },
        database: {
            ref: ref => {
                if (ref === 'users/organizer/players/request1') {
                    return {
                        once: async () => {},
                        transaction: async update => {
                            state.player = update(state.player);
                            return { snapshot: { val: () => state.player } };
                        }
                    };
                }
                assert.equal(ref, 'rsvpRequests/event1/request1');
                return { remove: async () => { state.removed = true; } };
            }
        },
        syncNewPlayerToRsvpEvents: async (...args) => {
            if (failSync) throw new Error('Sync failed');
            state.synced.push(args);
        }
    });
    const source = index.slice(index.indexOf('        async function processPlayerRequest('), index.indexOf('        function formatRsvpDate('));
    vm.runInContext(source, context);
    return { state, process: approve => context.processPlayerRequest({ eventId: 'event1', requestId: 'request1', name: 'Marie' }, approve) };
}

test('public request submits a trimmed name and reports success', async () => {
    const form = publicForm();
    await form.submit();
    assert.deepEqual(form.writes, [{ ref: 'rsvpRequests/event1', value: { name: 'Marie', createdAt: 'server-time' } }]);
    assert.equal(form.elements.requestName.value, '');
    assert.equal(form.elements.requestStatus.textContent, 'sent');
    assert.equal(form.elements.requestSubmit.disabled, false);
});

test('public request rejects closed or invalid submissions and reports server failures', async () => {
    const closed = publicForm({ closed: true });
    await closed.submit();
    assert.equal(closed.elements.requestStatus.textContent, 'closed');
    assert.equal(closed.writes.length, 0);
    const invalid = publicForm();
    invalid.elements.requestName.value = ' ';
    await invalid.submit();
    assert.equal(invalid.elements.requestStatus.textContent, 'invalid');
    const failure = publicForm({ fail: true });
    await failure.submit();
    assert.equal(failure.elements.requestStatus.textContent, 'error');
    assert.equal(failure.elements.requestSubmit.disabled, false);
});

test('approval adds a player, synchronizes lists, and then removes the request', async () => {
    const app = organizer();
    await app.process(true);
    assert.equal(app.state.player.name, 'Marie');
    assert.equal(app.state.player.score, 0);
    assert.deepEqual(app.state.synced, [['organizer', 'request1', 'Marie']]);
    assert.equal(app.state.removed, true);
});

test('failed synchronization keeps the request for a safe retry', async () => {
    const app = organizer({ failSync: true });
    await app.process(true);
    assert.equal(app.state.player.name, 'Marie');
    assert.equal(app.state.removed, false);
    assert.deepEqual(app.state.alerts, ['failed']);
    const retry = organizer({ existing: { name: 'Marie edited', score: 90 } });
    await retry.process(true);
    assert.equal(retry.state.player.score, 90);
    assert.deepEqual(retry.state.synced, [['organizer', 'request1', 'Marie edited']]);
    assert.equal(retry.state.removed, true);
});

test('rejection does not add a player, and duplicate names require confirmation', async () => {
    const rejected = organizer();
    await rejected.process(false);
    assert.equal(rejected.state.player, null);
    assert.equal(rejected.state.removed, true);
    const duplicate = organizer({ duplicate: true });
    await duplicate.process(true);
    assert.equal(duplicate.state.confirmed, 1);
    assert.equal(duplicate.state.player, null);
    assert.equal(duplicate.state.removed, false);
});
