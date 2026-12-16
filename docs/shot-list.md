# Shot list: clips still to make

Every scene below plays a drawn stand-in today (`"draw"` in `scenes.json`). To replace one, render the clip, encode it as the README says, put it in `clips/` and add `"clip": "<file>"` to that scene. Keep the length and the beat times, or update `decisionAt`, `window` and the caption `at` times to match. Death clips also need a `faceOverlay` track for the reaction shot.

Use the STYLE, CHARACTER and ENVIRONMENT blocks from `docs/prompt-bible.md` for every shot. Hero = Noodle.

## Lines to record

| Scene | Who | Line |
|---|---|---|
| desmond_hello | Desmond | Look at that. Already filling forms. I like this one. |
| desmond_hello | Cheryl | Please proceed to the Break Room for your mandatory welcome cake. |
| break_intro | Cheryl | Welcome to the Break Room. Snacks are complimentary. The snack machine is not. |
| break_dodge | Cheryl | Excellent lane discipline. Please enjoy one dented snack. |
| break_death_right | Cheryl | The snack machine has been notified of your interest. |
| break_death_stop | Cheryl | Standing still is only safe when the hazard is a laser. |
| coffee_intro | Cheryl | The cake is past the coffee machine. The coffee machine is having a hard day. |
| coffee_jump | Cheryl | Hydration is a shared responsibility. Here is your cake. |
| coffee_death | Cheryl | Coffee is a privilege. Swimming in it is not. |
| copy_intro | Cheryl | The Copy Room is printing your welcome packet. Please stand where the floor says. |
| copy_dodge | Cheryl | Your welcome packet is ready. All four thousand pages. |
| copy_death_left | Cheryl | Please file yourself under recycling. |
| copy_death_jump | Cheryl | You have been printed. Double sided. |
| shred_intro | Cheryl | Anything left on the floor is recycled automatically. |
| shred_stop | Cheryl | You pressed the emergency button. That will be noted. Positively. |
| shred_death | Cheryl | Your personnel file has been securely destroyed. So have you. |
| shred_death_jump | Cheryl | We admire the initiative. |
| elevator_intro | Cheryl | Desmond would like to see you. His office is on the top floor. |
| elevator_intro | Cheryl | We are experiencing a brief elevator incident. |
| elevator_jump | Cheryl | Jumping in a monitored corridor is a Level 2 violation. Jumping in an elevator is encouraged. |
| elevator_jump | Cheryl | Desmond's office is in the basement. It always was. |
| elevator_death | Cheryl | The plaque said jump. The plaque is always right. |
| final_choice | Desmond | There's my favorite new hire. I'm promoting you. Senior Folder. |
| final_choice | Desmond | Sign here. The pen is very eager. |
| final_choice | Cheryl | (recorded: `cheryl_02_benefits.mp3`) |
| final_leave | Desmond | Wait. Nobody reads the benefits. |
| final_leave | Cheryl | Exercising a documented benefit. Wonderful. |
| final_death_sign | Cheryl | Congratulations on your promotion. Your desk is the bottom drawer. |
| final_death_jump | Cheryl | Desmond is fine. Desmond is always fine. |

Recorded lines go in `audio/` and are added to the caption as `"audio": "file.mp3"`.

## Clips

Times are seconds from the start of the clip.

### Room 2: Break Room

| Scene | Clip | Length | What happens |
|---|---|---|---|
| desmond_hello | `desmond_hello.mp4` | 8.6 | Push in on Desmond's monitor in the corridor. He talks 0.3 to 3.6, steeples his fingers, smiles. |
| break_intro | `break_intro_walk.mp4` | 5.6 | Back view, Noodle walks down the Break Room corridor (MANDATORY FUN banner, KEEP LEFT arrow painted on the left of the floor, SNAX-O-MATIC vending machine on the right). At 3.0 the machine rattles and grows eyes, at 3.9 it starts tipping toward the centre. Hold 4.0 to 5.6 mid-tip (prompt window). |
| break_dodge | `break_success_dodge.mp4` | 3.4 | From the hinge: Noodle steps left, the machine crashes where he stood at 0.6, snacks spill. |
| break_death_right | `break_death_right.mp4` | 4.2 | He steps right into the fall (0.55 impact), reaction close-up 0.9 to 1.9, then a folder stack beside the fallen machine. |
| break_death_stop | `break_death_stop.mp4` | 4.2 | He stays put, the machine lands on him at 0.6, reaction 0.95 to 1.95, then only his tie and badge stick out from under it. |

### Room 2b: Kitchenette

| Scene | Clip | Length | What happens |
|---|---|---|---|
| coffee_intro | `coffee_intro.mp4` | 4.6 | Noodle walks on toward the counter. BREW-TRON turns red and shakes at 2.0, a wave of coffee rolls down the corridor from 2.6 and reaches his feet near 4.1. Prompt window 2.7 to 4.1. |
| coffee_jump | `coffee_success_jump.mp4` | 3.4 | He jumps, the wave passes under him, he lands on the far side at 0.95. |
| coffee_death | `coffee_death.mp4` | 4.4 | The wave takes him at 0.6, reaction 1.0 to 2.0, then a soggy folder stack with a mug on top, steaming. |

### Room 3: Copy Room

| Scene | Clip | Length | What happens |
|---|---|---|---|
| copy_intro | `copy_intro.mp4` | 4.6 | DUPLICATRON 9000 at the far wall, STAND HERE DURING PRINTING painted on the right of the floor. It rumbles at 2.4, display reads OUTPUT, and from 3.0 fires sheets in a stream sweeping from the left toward the centre. Prompt window 3.0 to 4.4. |
| copy_dodge | `copy_success_dodge.mp4` | 3.6 | He steps right onto the decal; the stream piles 4,000 pages where he was. |
| copy_death_left | `copy_death_left.mp4` | 4.2 | He steps left into the stream and is buried by 1.0, reaction 1.1 to 2.1, then a paper mound with his clipboard on top like a flag. |
| copy_death_jump | `copy_death_jump.mp4` | 4.2 | He jumps into the stream mid-air, same aftermath. |

### Room 4: Recycling

| Scene | Clip | Length | What happens |
|---|---|---|---|
| shred_intro | `shred_intro.mp4` | 4.0 | The floor becomes a conveyor at 1.0 and pulls Noodle toward SHRED-O-MATIC at the far door. A yellow and black EMERGENCY button on the left wall, sign above it IN CASE OF SHREDDING. Prompt window 1.6 to 3.2. |
| shred_stop | `shred_success_stop.mp4` | 3.6 | He lunges left and slaps the button at 0.25, the conveyor stops, the shredder coughs confetti. |
| shred_death | `shred_death.mp4` | 4.2 | He rides the belt into the teeth at 0.9, reaction 1.15 to 2.15, then confetti falling and his lanyard caught in the teeth. |
| shred_death_jump | `shred_death_jump.mp4` | 4.2 | He jumps forward, straight into the shredder. Same aftermath. |

### Room 5: Elevator

| Scene | Clip | Length | What happens |
|---|---|---|---|
| elevator_intro | `elevator_intro.mp4` | 5.6 | Front view, Noodle in the car, plaque IN CASE OF FREEFALL: JUMP on the left wall. Counter climbs 1 to 66, the cable snaps at 2.8 with sparks, the car drops, counter falls. Prompt window 3.4 to 5.0. The face overlay needs a track here (head at about x 0.50, y 0.17 of the frame). |
| elevator_jump | `elevator_success_jump.mp4` | 4.2 | He jumps at the last second, the car crashes at 0.45 while he is in the air, he lands safely at 1.4, counter reads B13, ding at 2.0. |
| elevator_death | `elevator_death.mp4` | 4.6 | He stays standing, crash at 0.4, reaction 1.0 to 2.0, then a folder stack under a swinging light. |

### Room 6: Desmond's office

| Scene | Clip | Length | What happens |
|---|---|---|---|
| final_choice | `final_choice.mp4` | 9.2 | Desmond on his monitor, lit EXIT sign with an arrow on the left wall. He talks 0.3 to 2.5 and 2.9 to 4.4. A PROMOTION AGREEMENT slides up at 2.6, a pen rolls in at 3.0. Prompt window 6.8 to 8.8. |
| final_leave | `final_success_leave.mp4` | 6.2 | Wide corridor, Desmond's monitor at the end. The exit door on the left swings open, light pours in, Noodle walks out by 4.4, white flash. |
| final_death_sign | `final_death_sign.mp4` | 4.8 | Noodle signs, Desmond laughs, reaction 1.5 to 2.5, then a folder stack labelled SENIOR FOLDER in front of the monitor. |
| final_death_jump | `final_death_jump.mp4` | 4.6 | He leaps at the monitor, the screen arcs with electricity at 0.7, reaction 1.2 to 2.2, then a smoking folder stack. |
