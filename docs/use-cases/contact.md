# Contact

These use cases run against a local build with a stand-in creature: the tester answers the two contact routes with fixed replies. A **draft** is the message the creature offers to carry. A **note** is a draft shown on a scrap of parchment.

**UC-18 Find the bottle.** Steps: open the site in a desktop window; look at the water between the third and fourth arms; watch for ten seconds; rest the pointer on the bottle. Expected: a corked bottle floats there, and its paper reads "Contact", underlined; the bottle sways on its own; it comes to rest while the pointer is on it.

**UC-19 Open the chat.** Steps: follow "Contact". Expected: dark ink swells from the creature's body until it covers the middle of the scene; the opening line from the content sheet can be read inside it; a place to type holds the keyboard focus; the creature's big eye stays in view.

**UC-20 Talk with the creature.** Steps: open the chat; type a line; send it. Expected: the visitor's line appears; the creature's reply appears beneath it, word for word as the stand-in sent it; every line stays inside the dark ink; the place to type is empty and holds the focus again.

**UC-21 Read and send a draft.** Steps: open the chat; send lines until the stand-in offers a draft; read the note; choose "Send it". Expected: the note shows the draft's name, company, email address, and body, word for word; nothing is sent before "Send it" is chosen; while the draft is on its way, "Change it" does nothing; afterwards exactly one draft has been sent, the same one, and the sent line from the content sheet can be read.

**UC-22 Change a draft.** Steps: reach a note; choose "Change it"; type what to change; send it. Expected: the place to type takes the focus; the line goes to the creature; the next draft the stand-in offers replaces the first on the note; nothing has been sent.

**UC-23 Close the chat.** Steps: open the chat; choose "(close)"; open it again; press Escape. Expected: each time the ink thins away, the whole scene can be read again, and the bottle holds the keyboard focus.

**UC-24 Write by form.** Steps: have the stand-in answer that it cannot reply; open the chat; send a line. Expected: the form intro from the content sheet appears with four fields, for a name, a company, an email address, and a message; filling them and choosing "Send it" sends one draft holding those four values, and the sent line can be read.

**UC-25 Hear that sending failed.** Steps: have the stand-in refuse the send; reach a note; choose "Send it". Expected: the failed line from the content sheet can be read; the note stays; "Send it" can be chosen again.

**UC-26 Use the keyboard only.** Steps: press Tab until the bottle holds the focus; press Enter; type a line and press Enter; reach a note; press Tab to "Send it" and press Enter. Expected: the bottle comes after the last project link; Enter on the bottle opens the chat; Enter in the place to type sends the line; the note's two buttons can be reached and chosen by keyboard.

**UC-27 Chat on a phone.** Steps: open the site on a phone screen; tap the bottle; send a line. Expected: the bottle floats past the tip of the third arm; the ink covers most of the screen below the creature's body; every line and button can be read and tapped without a pinch; the page does not scroll sideways.

**UC-28 Chat with motion off.** Steps: set the device to reduce motion; open the site; watch the bottle for ten seconds; follow "Contact". Expected: the bottle does not move; the ink and the opening line appear at once, without swelling.

**UC-29 Change a draft in a full chat.** Steps: have the stand-in offer its draft only after the visitor's tenth line; send ten lines; choose "Change it"; change the message; choose "Send it". Expected: the form appears holding the draft's four values; one draft goes out with the changed message, with no further line to the creature; the sent line can be read.
