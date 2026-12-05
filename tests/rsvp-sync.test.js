const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const source = html.slice(
    html.indexOf('        function syncNewPlayerToRsvpEvents('),
    html.indexOf('        function deleteRsvpEvent(')
);

function createSync(eventIds, events, options = {}) {
    const calls = [];
    const database = {
        ref(refPath) {
            if (refPath === 'users/organizer/rsvpEvents') {
                return {
                    once: async () => {
                        if (options.indexError) throw options.indexError;
                        return { forEach: callback => eventIds.forEach(key => callback({ key })) };
                    }
                };
            }
            const id = refPath.slice('rsvp/'.length);
            return {
                once: async () => ({ exists: () => !!events[id] }),
                transaction: async update => {
                    calls.push(id);
                    if (options.errorId === id) throw new Error('Permission denied');
                    if (options.deleteId === id) delete events[id];
                    const value = update(events[id] || null);
                    if (value !== undefined) events[id] = value;
                }
            };
        }
    };
    const context = vm.createContext({ database });
    vm.runInContext(source, context);
    return { sync: context.syncNewPlayerToRsvpEvents, calls };
}

test('adds the player to all existing lists without changing responses', async () => {
    const events = {
        first: { players: { old: { name: 'Alice' } }, responses: { old: { status: 'yes' } } },
        second: { date: '2026-12-10', responses: { old: { status: 'no' } } }
    };
    const { sync } = createSync(['first', 'second'], events);
    await sync('organizer', 'new', 'Bob');
    assert.deepEqual(JSON.parse(JSON.stringify(events)), {
        first: { players: { old: { name: 'Alice' }, new: { name: 'Bob' } }, responses: { old: { status: 'yes' } } },
        second: { date: '2026-12-10', players: { new: { name: 'Bob' } }, responses: { old: { status: 'no' } } }
    });
});

test('does not recreate lists deleted before or during synchronization', async () => {
    const events = { removedDuring: { players: {} } };
    const { sync, calls } = createSync(['removedBefore', 'removedDuring'], events, { deleteId: 'removedDuring' });
    await sync('organizer', 'new', 'Bob');
    assert.deepEqual(events, {});
    assert.deepEqual(calls, ['removedDuring']);
});

test('handles no lists and reports read or transaction failures', async () => {
    await createSync([], {}).sync('organizer', 'new', 'Bob');
    await assert.rejects(createSync([], {}, { indexError: new Error('Read failed') }).sync('organizer', 'new', 'Bob'), /Read failed/);
    await assert.rejects(createSync(['first'], { first: {} }, { errorId: 'first' }).sync('organizer', 'new', 'Bob'), /Permission denied/);
});

test('adding a player triggers list synchronization and reports synchronization errors', async () => {
    let submit;
    const calls = [];
    const alerts = [];
    const context = vm.createContext({
        playerForm: { addEventListener: (event, handler) => { submit = handler; } },
        playerName: { value: ' Bob ' },
        averageScore: { value: '' },
        editIndex: { value: '' },
        window: { currentUserId: 'organizer' },
        playersRef: {
            push: () => ({
                key: 'new',
                set: async player => { calls.push(['saved', player.name]); }
            })
        },
        syncNewPlayerToRsvpEvents: async (...args) => {
            calls.push(['sync', ...args]);
            throw new Error('Permission denied');
        },
        resetForm: () => calls.push(['reset']),
        translations: { fr: { alertRsvpAutoSyncError: 'Sync failed' } },
        currentLang: 'fr',
        alert: message => alerts.push(message),
        console: { log() {}, error() {} }
    });
    const formSource = html.slice(html.indexOf('        // Form submit'), html.indexOf('        // Cancel edit'));
    vm.runInContext(formSource, context);
    submit({ preventDefault() {} });
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(calls, [
        ['saved', 'Bob'],
        ['reset'],
        ['sync', 'organizer', 'new', 'Bob']
    ]);
    assert.deepEqual(alerts, ['Sync failed']);
});
