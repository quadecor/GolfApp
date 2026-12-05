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

> **Note:** The app must be hosted at a public URL (e.g., GitHub Pages or Firebase Hosting) for shared links to work for other people.

When the organizer adds a player, the player is also added to existing attendance lists without changing their responses. If synchronization fails, use **Sync Players / Synchroniser les joueurs** on the affected lists.

The Firebase Realtime Database security rules must allow public access to the `rsvp` path, for example:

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
    }
  }
}
```

With these rules, only the logged-in organizer who created a list can edit or delete it, anyone with the link can read the list and submit a response, and responses are refused by the server once the optional confirmation deadline has passed.

---

Made with ❤️ for golf enthusiasts
