# ⛳ Golf Players Manager

A web application for managing golf players and tracking their average scores, with real-time cloud database synchronization using Firebase.

## Features

- ✅ Add, edit, and delete players
- ✅ Track average scores for each player
- ✅ Automatic ranking system (best score first)
- ✅ Statistics dashboard showing total players, average score, and best player
- ✅ Real-time cloud synchronization with Firebase
- ✅ Access data from any device
- ✅ Shareable attendance (RSVP) links — players confirm their presence for a game date
- ✅ Modern, responsive design

## Live Demo

Visit the app: [Your GitHub Pages URL will be here]

## How to Use

1. Open the application in your web browser
2. Click "Add New Player" to create a player profile
3. Enter player name and average golf score
4. View all players sorted by rank in the table
5. Edit or delete players as needed
6. Access your data from any device!

## Technologies Used

- HTML5
- CSS3 (with modern gradients and animations)
- Vanilla JavaScript
- Firebase Realtime Database

## Setup

Simply open `index.html` in any modern web browser. The app connects to Firebase automatically.

## Firebase Configuration

The app is pre-configured to connect to a Firebase Realtime Database. All player data is stored securely in the cloud.

## Attendance (RSVP) Links

From the **✅ Attendance / Présences** tab, the organizer picks a game date and creates a shareable link (`rsvp.html?e=<eventId>`). The link can be shared on Messenger — anyone who opens it sees the full player list and can check ✅ Present or ❌ Absent next to their name, without logging in. Responses appear in real time in the organizer's Attendance tab. The organizer can pick the **game location(s)** from the courses already configured, add a **message from the organizers** shown on the public page, set an optional **confirmation deadline** (after which the page no longer accepts answers), and use **🏌️ Organize game with confirmed players** to open the Planning tab with the confirmed players (and the course, if a single location was chosen) pre-selected. The public page is displayed in French by default, with an FR/EN toggle.

## Grouping in the Planning tab

- Groups are made of 4 players whenever possible. When the selected players do not fill every foursome, the players are spread evenly so groups of 3 are used instead of a leftover group of 1 or 2 (9 players → 3+3+3, 10 → 4+3+3, 5 → 3+2). This can be turned off with the **"Use groups of 3…"** checkbox.
- **✋ Organize groups myself** creates empty groups and lists only the selected players (for example the confirmed ones) so the admin can place them manually; groups can still be edited, swapped, added or removed after generation.
- When an already saved game is edited and saved again, a window summarizes what changed (players added, removed or moved with their new tee time, date, course, first tee time) and offers to share it (native share or copy to the clipboard) together with the updated groups.

> **Note:** The app must be hosted at a public URL (e.g., GitHub Pages or Firebase Hosting) for shared links to work for other people.

When the organizer adds a player, the player is also added to existing attendance lists without changing their responses. If synchronization fails, use **Sync Players / Synchroniser les joueurs** on the affected lists.

Visitors who cannot find their name can submit a request before the attendance deadline. The organizer sees the pending count on the **Players / Joueurs** tab and can approve or reject requests there. Approval adds the player to the roster and existing attendance lists; the player must then confirm their own attendance. Requests are visible only to the organizer. In-app notifications appear while the organizer is signed in; there are no push or email notifications.

**Required before enabling this feature:** add the `rsvpRequests` rules below directly under `rules`, alongside `users` and `rsvp`, in the Firebase Realtime Database console. Preserve any other rules already in use. If you used the earlier example with `rsvpRequests` nested inside `rsvp/$eventId`, remove that misplaced block and add the root-level block instead. The application cannot submit or display requests without these rules. The following is a complete example including the existing `users` and `rsvp` rules, not an instruction to replace a different production configuration:

```json
{
  "rules": {
    "users": {
      "$uid": {
        ".read": "auth != null && auth.uid === $uid",
        ".write": "auth != null && auth.uid === $uid"
      }
    },
    "rsvp": {
      "$eventId": {
        ".read": true,
        ".write": "auth != null && (!data.exists() || data.child('organizerUid').val() === auth.uid)",
        "responses": {
          ".write": "!root.child('rsvp').child($eventId).child('deadline').exists() || now <= root.child('rsvp').child($eventId).child('deadline').val()"
        }
      }
    },
    "rsvpRequests": {
      "$eventId": {
        ".read": "auth != null && root.child('rsvp').child($eventId).child('organizerUid').val() === auth.uid",
        ".write": "auth != null && root.child('rsvp').child($eventId).child('organizerUid').val() === auth.uid",
        "$requestId": {
          ".write": "!data.exists() && newData.exists() && root.child('rsvp').child($eventId).exists() && (!root.child('rsvp').child($eventId).child('deadline').exists() || now <= root.child('rsvp').child($eventId).child('deadline').val())",
          ".validate": "newData.hasChildren(['name', 'createdAt'])",
          "name": {
            ".validate": "newData.isString() && newData.val().length >= 2 && newData.val().length <= 80"
          },
          "createdAt": {
            ".validate": "newData.isNumber()"
          },
          "$other": {
            ".validate": false
          }
        }
      }
    }
  }
}
```

With these rules, only the logged-in organizer who created a list can edit or delete it or read and process its requests. Anyone with the link can read the list and submit a response or a new request; both submissions are refused by the server once the optional confirmation deadline has passed. Anonymous visitors cannot modify or delete requests.

---

Made with ❤️ for golf enthusiasts
