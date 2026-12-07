# BUSTED! Hidden Clue Detective — Complete 6-Case Campaign Pack

All 6 launch cases are PEGI-12 compliant (zero gore, zero simulated gambling, zero third-party IP), complete with 24 suspects, 48 branching interrogation replies, 60 clues (eye/loupe/UV + Mastermind riddles + machine-readable deduction effects), 18 red herrings, 18 interactive Wild Gags, and the 6-case **Gus the Pigeon** mastermind arc.

---

# CASE 1 — "The Purr-loined Collar" (tutorial, difficulty 1/5)

- **Setting:** sun deck of the S.S. *Meowjesty*, a billionaire's mega-yacht built entirely for cats: scratching-post masts, fish-shaped pool, sushi conveyor buffet, tiny cabanas, a disco ball over a velvet birthday cushion.
- **Palette:** turquoise sea + coral pink, accent gold. Hero light: the disco ball.
- **Hook:** "A billionaire's cat lost her diamond collar at her own birthday gala, and every guest has fur on their hands."
- **Premise:** Duchess Fluffington III, a magnificently grumpy Persian, was mid-"Happy Birthday" when a seagull flew into the disco ball and the deck lights died for two minutes. When they came back, her diamond collar, the Sparkle Grande, was gone. The yacht is at sea. The thief is still aboard.
- **Crime mechanics (truth):** Duchess bites anyone within arm's reach, so the thief unhooked the collar from two metres away with a grabber, during the 3:07 PM blackout, then hid it in a drink.
- **Culprit:** `c1_s_c` Chip Wexley.

## Suspects

| ID | Name and silhouette | Alibi | Tell |
|---|---|---|---|
| `c1_s_a` | **Captain Barnaby Brine.** Enormous captain's hat, anchor-shaped beard, peg leg that is actually a scratching post. | "At the helm the whole time." | Violently allergic to cats. Sneezes mid-sentence. |
| `c1_s_b` | **Madame Coco LaRue.** Celebrity pet stylist. Towering pink wig shaped like a poodle, scissor holster on each hip. | "Blow-drying a Pomeranian in the salon cabana." | Narrates everyone's hair flaws out loud. |
| `c1_s_c` | **Chip Wexley.** The billionaire's nephew, wannabe influencer. Neon visor, selfie stick, socks with sandals, neon sunscreen stripe on his nose. | "Livestreaming my smoothie. Non-stop. Ask my 11 followers." | Cannot stop filming, including his own interrogation. |
| `c1_s_d` | **Chef Sven Halibut.** Tall, thin sushi chef in a hat shaped like a whole fish. | "Rolling four hundred tuna rolls." | Answers every question with a fish fact. |

### Interrogations
- **Captain Brine:** "I never left the wh— AH-CHOO —eel, detective!"
  - A ★ "Bless you. How close can you get to a cat?" → "Three metres. Then my face inflates." *Bonus Fact: he physically could not approach Duchess.*
  - B "Is that peg leg… shredded?" → "The cats think I'm furniture. I've made peace with it."
- **Madame Coco:** "Darling, I only steal *looks*."
  - A ★ "Where were you at 3:07?" → "Mid-fluff. I photograph every masterpiece. Check my mirror." *Bonus Fact: points to clue `c1_k_04`.*
  - B "Rate my hair." → "It's giving 'wet question mark'. I love it. I hate it."
- **Chip Wexley:** "Chat, say hi to the detective! Like and subscribe!"
  - A ★ "Your stream never stopped?" → "Never! Well, the phone 'overheated' for, like, two minutes. Unrelated!" *Bonus Fact: points to clue `c1_k_08`.*
  - B "Nice sunscreen." → "SPF 100, neon edition. Glows in the dark. Why are you writing that down?"
- **Chef Sven:** "The tuna knows nothing. I know less."
  - A ★ "Could you leave your station?" → "One roll every six seconds. A gap in the belt is a gap in my soul." *Bonus Fact: points to clue `c1_k_05`.*
  - B "Fish fact, please." → "A halibut has both eyes on one side. Like a suspect."

## Clues (10)

| ID | Clue | Where it hides | Tool | Mastermind riddle | Deduction Fact | Effect |
|---|---|---|---|---|---|---|
| `c1_k_01` | Unhooked Collar Clasp | On the empty velvet cushion, centre stage, beside a "BITE RADIUS: 2 M" sign | eye | "Where the birthday girl sat, something came un-clicked." | The clasp was unhooked from outside Duchess's bite radius. The thief used a long reach tool. | KEY |
| `c1_k_02` | Seagull in the Disco Ball | Tangled in the disco-ball wiring overhead, looking embarrassed, clock beside it stopped at 3:07 | eye | "The party's sun went dark because of one clumsy guest with wings." | The blackout lasted two minutes, starting 3:07 PM. That is the theft window. | KEY |
| `c1_k_03` | Sneeze-Tissue Trail | Crumpled tissues running along the upper bridge and stopping dead at the bridge door | eye | "Follow the little white clouds to where they stop." | The Captain's tissue trail never leaves the bridge. | CLEARS:a |
| `c1_k_04` | Salon Polaroid | Pinned to the salon cabana mirror: Coco mid-blow-dry, wall clock reading 3:07 | loupe | "A frozen moment, a fluffy dog, a clock that tells the truth." | Coco was photographed in the salon at the exact minute of the blackout. | CLEARS:b |
| `c1_k_05` | Conveyor Roll Counter | Tiny brass counter on the sushi belt reading "400", rolls in an unbroken chain | loupe | "Count the little soldiers marching round. Not one is missing." | One roll every six seconds with no gap. The chef never left his station. | CLEARS:d |
| `c1_k_06` | Neon Handprint | On the deck railing beside the cushion | uv | "Lights out, and a hand waves hello from the rail." | The thief wears glow-in-the-dark neon sunscreen. | POINTS:c |
| `c1_k_07` | Selfie Stick with Grabber Claw | Leaning on the smoothie bar, extended two metres, a tuft of white Persian fur in the claw | eye | "A long arm for vain people, holding something soft." | A two-metre selfie stick with a claw attachment, with Duchess's fur in it. | POINTS:c |
| `c1_k_08` | Paused Livestream | Phone on a tripod by the pool; the stream timeline shows "PAUSED 3:07–3:09" | loupe | "The show that never stops… stopped." | Chip's "non-stop" stream has a two-minute hole exactly at the blackout. | BREAKS_ALIBI:c |
| `c1_k_09` | Glitter Footprints | From the cushion to the smoothie bar: diamond-dust prints of a sandal with a sock ridge | uv | "Sparkling steps from a man who dresses his toes twice." | Diamond dust tracked by someone wearing socks with sandals. | POINTS:c |
| `c1_k_10` | Lumpy Kale Smoothie | On the smoothie bar, one green drink with a sparkle and a bent straw | eye | "The one drink nobody on this boat would ever steal." | The collar is hidden in a kale smoothie. | CLINCHER:c |

## Red herrings (3)
- `c1_h_1` **Shiny Fishing Lure** dangling off the stern. → "That's a lure. The fish aren't suspects. Yet."
- `c1_h_2` **Captain's Locked Treasure Chest.** Pops open: allergy medicine, to the brim. → "Forty bottles of antihistamine. The only crime here is his sinuses."
- `c1_h_3` **Seagull with Something Shiny.** It drops a bottle cap. → "A bottle cap. He's a collector, not a criminal."

## Wild Gags (3)
- `c1_g_1` **DJ Scratch.** A tuxedo cat at the DJ decks "scratching" records by shredding them with his claws; a pile of ruined vinyl grows behind him. *Tap:* record-scratch, the whole dance floor of cats freezes, then forms a conga line.
- `c1_g_2` **The Lobster Break-Out.** Lobsters escaping the buffet tank down a rope ladder made of spaghetti; one wears a napkin as a disguise and a tiny sailor hat. *Tap:* a spotlight snaps on, every lobster freezes in an "innocent" pose, one whistles.
- `c1_g_3` **The Unspillable Butler.** A butler being towed behind the yacht on water skis by a team of harnessed dolphins, holding a silver tray with one full teacup. *Tap:* he hits a wave, does a full flip, lands, and the tea is perfect. Tiny "ding".
- **Spot Gus:** perched on the crow's-nest scratching post with an espresso, next to the Golden Feather and a card: "Collars are worth followers. A Friend."

## Endings
- **Right (Chip):** "BUSTED! Chip Wexley tried to trade diamonds for followers. He gains four million viewers during his own arrest, and Duchess bites him on stream. Twice."
- **Wrong, Captain:** "You accuse the Captain. He sneezes so hard his hat achieves orbit. The real thief leaves on a jet ski."
- **Wrong, Coco:** "You accuse Coco. She gives Biscuit a poodle perm out of spite. He likes it. That's the worst part."
- **Wrong, Chef:** "You accuse the Chef. He weeps into the rice. Four hundred rolls, ruined by salt. You monster."

## Image-generator briefs
- **Base plate `{PALETTE}`:** "turquoise sea and coral pink with gold accents". Subject: "sun deck of a luxury mega-yacht designed for cats, scratching-post masts, fish-shaped swimming pool, sushi conveyor buffet, tiny striped cabanas, DJ booth, velvet cushion on a small stage under a disco ball, smoothie bar, upper bridge with ship's wheel, open sea and a small island behind".
- **UV marks:** "a neon green handprint on the railing, a trail of glittering sandal footprints across the deck".

---

# CASE 2 — "The Waxy Thundercake" (difficulty 2/5)

- **Setting:** Grimsby's Wax Museum of Mild Horrors, hosting the Midnight Bake-Off in its Great Hall. The wax figures are all historical nobodies ("Inventor of the Paperclip", "World's Third-Tallest Man", a whole Hall of Butlers).
- **Palette:** plum purple + candle amber, accent slime green. Hero light: a huge dripping candelabra over the judge's table. Chroma for sprites: magenta.
- **Hook:** "The judge bit into the champion's cake and it was made of wax. So where did the real cake go?"
- **Premise:** At the stroke of midnight, judge Dame Prudence Crumble bit into the showstopper Triple-Storm Thundercake and her dentures stuck fast. Someone had swapped the cake for a flawless wax replica. The real one is missing, and the Golden Whisk cannot be awarded until it is found.
- **Crime mechanics (truth):** the thief sculpted the replica from melted gift-shop candles using borrowed workshop tools, made the swap in the dark, and then ate the entire real cake on the spot.
- **Culprit:** `c2_s_d` "Exhibit 13", who is not a wax figure at all.

## Suspects

| ID | Name and silhouette | Alibi | Tell |
|---|---|---|---|
| `c2_s_a` | **Count Viktor von Custard.** Rival baker in full vampire costume: cape, widow's-peak wig, plastic fangs that keep falling out. | "I vas in my coffin. Proofing dough." | Loudly, proudly dairy-free. |
| `c2_s_b` | **Mildred Mopp.** Tiny night janitor with a mop twice her height and a key ring the size of a hula hoop. | "Mopping the Hall of Sneezes." | Knows every secret passage and resents every footprint. |
| `c2_s_c` | **Professor Waxley Drip.** The museum's sculptor. Lanky, hair shaped like a candle flame, apron crusted with drips, always slightly melting. | "Fixing the nose on the Paperclip Inventor." | The only person alive who could sculpt that replica. He knows it looks bad. |
| `c2_s_d` | **Exhibit 13, "The Unknown Butler".** A wax butler frozen mid-bow with a silver tray. Listed as a suspect "for completeness". | "…" | Does not move. Does not speak. Occasionally the eyes are somewhere else. |

### Interrogations
- **Count Viktor:** "I never touch butter. It is my garlic."
  - A ★ "The Thundercake was 40% butter." → "Then I could not eat it if I vanted to! Read my pin!" *Bonus Fact: points to clue `c2_k_03`.*
  - B "Your fangs are in the batter." → "…Zat is a secret ingredient now."
- **Mildred Mopp:** "Sixty years I've mopped this floor. Nobody walks on my wet."
  - A ★ "Anyone living here who shouldn't be?" → "Something in the Butler hall keeps using my toothpaste." *Bonus Fact: points to clue `c2_k_09`.*
  - B "Any secret passages?" → "Nine. I'm not telling you eight of them."
- **Professor Drip:** "Yes, I could have made it. No, I'm not flattered. A little flattered."
  - A ★ "Who borrowed your tools?" → "Someone in white gloves. I never wear gloves. Wax doesn't stick to me any more." *Bonus Fact: points to clue `c2_k_06`.*
  - B "Are you… dripping?" → "It's a warm room. Don't make it weird."
- **Exhibit 13:** *(silence. A single bead of sweat.)*
  - A ★ "Blink twice if you ate the cake." → *(Blinks once. Then, panicking, a second time.)* *Bonus Fact: "Exhibit 13 blinks."*
  - B "Lovely workmanship." → *(The smallest, proudest smile.)*

## Clues (10)

| ID | Clue | Where it hides | Tool | Mastermind riddle | Deduction Fact | Effect |
|---|---|---|---|---|---|---|
| `c2_k_01` | Wax Thundercake | On the judge's table, a set of dentures still stuck in it | eye | "A feast for the eyes that fights back when bitten." | The "cake" is vanilla candle wax. Somebody sculpted a perfect replica. | KEY |
| `c2_k_02` | Lightning Sprinkle Trail | Glowing sprinkles from the judge's table into the Hall of Butlers | uv | "The storm left its stars on the floor. Follow them home." | The real cake's glow-in-the-dark sprinkles lead into the Hall of Butlers. | KEY |
| `c2_k_03` | "Dairy-Free 4 Life" Pin | On the Count's cape, hung over his coffin lid, next to a bottle of lactose pills | loupe | "A tiny vow pinned to the night." | The Count cannot eat butter. Whoever took the cake ate all of it. | CLEARS:a |
| `c2_k_04` | Licked-Clean Cake Stand | Behind the velvet rope in the Hall of Butlers, with one dessert fork | loupe | "A throne with no king left on it, polished by a tongue." | The thief ate the whole cake on the spot, with a tiny dessert fork. | KEY |
| `c2_k_05` | Wet Floor Sign Parade | A chain of eleven "CAUTION" signs and wet footprints running down the East Wing, plus her mop log clipboard stamped 11:50–12:10 | eye | "Yellow sentries in a row guard somebody's innocence." | Mildred's wet trail runs unbroken through the East Wing across midnight. | CLEARS:b |
| `c2_k_06` | Tool Sign-Out Sheet | Clipboard on the workshop door: "Carving tools, borrowed by ___" with only a white-gloved thumbprint | loupe | "Borrowed without a name, signed by a thumb in a glove." | The sculpting tools were taken by someone wearing white gloves. | POINTS:d |
| `c2_k_07` | The Warm Nose | The Paperclip Inventor's freshly sculpted nose, still soft, tagged "WET WAX 11:58", a ladder beside it | eye | "The newest face in the room is still deciding its shape." | The Professor was up a ladder across the hall, finishing a nose at 11:58. | CLEARS:c |
| `c2_k_08` | Candle Stub Stash | Inside a little door in the pedestal of Exhibit 13: sixty melted vanilla candles and a camping stove | eye | "Beneath still feet, sixty small lights gave their lives." | The replica was cast from gift-shop candles, inside Exhibit 13's own pedestal. | POINTS:d |
| `c2_k_09` | The Secret Bedroom | Behind the Hall of Butlers backdrop: glowing toothpaste dots, a sleeping bag outline, three years of pizza coupons | uv | "Somebody's home where nobody lives." | Someone has been living in the Hall of Butlers for three years. | POINTS:d |
| `c2_k_10` | The Frosting Moustache | On Exhibit 13's upper lip: blue buttercream and one sprinkle | loupe | "Wax does not get hungry. So why the blue moustache?" | Wax figures do not get frosting moustaches. | CLINCHER:d |

## Red herrings (3)
- `c2_h_1` **Wax Baker Holding a Perfect Cake.** → "That's wax. So is he. So is the cake. This whole building is a candle, detective."
- `c2_h_2` **Coffin Full of White Powder.** → "Flour. He's proofing sourdough in a coffin. Weird, not illegal."
- `c2_h_3` **Purple Handprint on the Wall,** jar beneath it. → "Grape jelly. Seedless. That's the real crime."

## Wild Gags (3)
- `c2_g_1` **Ghost on a Break.** A bedsheet ghost at the vending machine, counting coins; the snack gets stuck. *Tap:* he reaches through the glass, grabs it, and gets stuck halfway. Muffled "boo…"
- `c2_g_2` **The Melting Soprano.** A wax opera singer placed too close to the ovens, slowly drooping while holding her high note, which slides down into a bass rumble. *Tap:* a contestant fans her with a baking tray and the note climbs back up.
- `c2_g_3` **The Skeleton Contestant.** The anatomy skeleton has entered the bake-off and is whisking furiously. *Tap:* he taste-tests; the batter falls straight through his ribs into the bowl; proud thumbs-up.
- **Spot Gus:** sitting in the candelabra dunking a biscotti, beside the Golden Feather and a card: "You've stood still long enough. Treat yourself. A Friend."

## Endings
- **Right (Exhibit 13):** "BUSTED! Exhibit 13 has a name: Stan Still, living statue, rent dodger, cake enthusiast. He hadn't moved in three years. He moved for buttercream."
- **Wrong, Count:** "You accuse the Count. He faints into his coffin, the lid slams, and his fangs land in the judge's tea."
- **Wrong, Mildred:** "You accuse Mildred. She mops you out of the building. Thoroughly. There's a wet floor sign on you now."
- **Wrong, Professor:** "You accuse the Professor. He cries wax tears, which harden. He has to be chiselled off the floor."

## Image-generator briefs
- **Base plate `{PALETTE}`:** "plum purple and warm candle amber with slime green accents". Subject: "great hall of a spooky-but-cosy wax museum at midnight set up as a baking contest, rows of baking stations with ovens and mixing bowls, judge's table under a giant dripping candelabra, wax figures on pedestals along the walls, a side hall of wax butlers behind a velvet rope, a sculptor's workshop door, a vending machine, an upright coffin, arched windows with lightning outside".
- **UV marks:** "a trail of glowing star-shaped sprinkles across the floor, glowing toothpaste dots and a sleeping-bag outline behind a backdrop".

---

# CASE 3 — "The Zero-G Ketchup Caper" (difficulty 3/5)

- **Setting:** The Milky Whey, a chrome retro diner in orbit, with the gravity switched OFF. Burgers, fries, milkshake blobs and customers all drift in mid-air. Booths on the floor, stools on the wall, a jukebox on the ceiling.
- **Palette:** deep indigo + neon pink, accent cyan and ketchup red. Hero light: the pink neon "EAT" sign. Chroma for sprites: green.
- **Hook:** "Someone switched off the gravity at the galaxy's greasiest diner and floated away with the last bottle of Cosmic Ketchup in the universe."
- **Premise:** At the peak of the lunch rush somebody pulled the gravity lever. In the floating chaos the display dome holding Bottle No. 1 of Cosmic Ketchup (vintage 2087) was emptied. The Galactic Food Critic lands in ten minutes.
- **Crime mechanics (truth):** when gravity went off, everyone drifted helplessly except one individual with magnetic feet, who walked across the ceiling, opened the dome with the staff code, and put the bottle somewhere very cold.
- **Culprit:** `c3_s_d` SPUD-9, the busboy robot. Motive: the display case was two degrees too warm.

## Suspects

| ID | Name and silhouette | Alibi | Tell |
|---|---|---|---|
| `c3_s_a` | **Flo Nebula.** Veteran waitress on rocket roller-skates; a beehive hairdo storing pens, straws and one small potted plant. | "Table 9, refilling coffee. Upward." | Her skates leave scorch marks everywhere she goes. |
| `c3_s_b` | **Zorp.** Three-eyed green tourist in a Hawaiian shirt with a camera on each tentacle. | "Zorp was photographing the 'napkin'." | Leaves slime. Obsessed with ketchup. Looks extremely guilty. |
| `c3_s_c` | **Chef Buzz Griddle.** Fry cook with a jetpack grill and a moustache shaped like rocket fins. | "Flipping burgers. They don't come down." | Mustard purist. Calls ketchup "the enemy". |
| `c3_s_d` | **SPUD-9.** Busboy robot shaped like a bin with a bow tie, clamp hands and magnetic feet. | "I WAS RECHARGING. BEEP. THAT IS NOT A LIE. BEEP." | His chest light turns red when he lies. |

### Interrogations
- **Flo:** "Hon, I've been floating since noon and my feet still hurt."
  - A ★ "Where do those skates take you?" → "Table 9 and the coffee pot. Check the burns, sugar. I sign my work." *Bonus Fact: points to clue `c3_k_05`.*
  - B "Coffee, please." → *(pours it upward)* "It'll come down eventually. Everything does. Except tips."
- **Zorp:** "Zorp loves the red sauce. Zorp has consumed forty-seven of the small free ones."
  - A ★ "Did you open the display case?" → "Zorp does not know the door-numbers. Zorp only knows 'napkin'." *Bonus Fact: Zorp has no staff code.*
  - B "What's your planet like?" → "Similar. Fewer napkins."
- **Chef Buzz:** "Ketchup is a tomato's cry for help. Mustard is the answer."
  - A ★ "So you'd love it gone." → "I'd frame its absence! But I had thirty-one burgers in the air." *Bonus Fact: points to clue `c3_k_06`.*
  - B "Why is that mustard wearing a sweater?" → "He gets cold."
- **SPUD-9:** "I WAS RECHARGING. BEEP."
  - A ★ "Your light just turned red." → "THAT IS MOOD LIGHTING. BEEP." *Bonus Fact: SPUD-9's light turns red when he lies.*
  - B "What's the correct storage temperature for ketchup?" → "BELOW FOUR DEGREES. ALWAYS. I FEEL VERY STRONGLY ABOUT THIS."

## Clues (10)

| ID | Clue | Where it hides | Tool | Mastermind riddle | Deduction Fact | Effect |
|---|---|---|---|---|---|---|
| `c3_k_01` | The Gravity Lever | Wall by the kitchen door, labelled with a big red arrow, two parallel dents in the handle | eye | "The thing that keeps your feet honest has been pinched." | The lever was pulled by a clamp, not by fingers. | KEY |
| `c3_k_02` | Empty Display Dome | Floating open above the counter, plaque still inside, keypad lit green | eye | "A glass bell with no clapper, opened politely." | The dome was opened with the staff code. Nothing was smashed. An inside job. | KEY |
| `c3_k_03` | Zorp's Napkin Photos | Twelve instant photos drifting over booth 4, all of one napkin, each with a tentacle in frame, time-stamped across the theft | loupe | "Twelve portraits of the dullest thing in the room." | Zorp was photographing a napkin through the entire theft. | CLEARS:b |
| `c3_k_04` | Frost Prints on the Dome | Two clamp-shaped cold marks on the glass | uv | "Something touched the bell with winter in its hands." | Whatever opened the dome has freezing-cold clamps. | POINTS:d |
| `c3_k_05` | Scorch Loops | Burn rings on the floor circling Table 9 and the coffee station only, with a chain of coffee blobs | eye | "A skater's autograph, burnt in circles." | Flo's skate burns never come near the display dome. | CLEARS:a |
| `c3_k_06` | The Order Spike | Thirty-one tickets on the kitchen spike, each with a mustard thumbprint, stamped 12:00–12:10 | loupe | "A paper tower of yellow thumbs." | The Chef plated thirty-one burgers during the float. He never left the grill. | CLEARS:c |
| `c3_k_07` | Ceiling Bootprints | Square prints walking across the ceiling from the charging dock to the dome to the kitchen | uv | "Look up. Somebody refused to float." | Someone walked during zero gravity. Only magnetic feet can do that. | POINTS:d |
| `c3_k_08` | Unplugged Charging Dock | In the corner, cable drifting free, display reading "LAST CHARGE 11:42" | eye | "A bed that hasn't been slept in." | SPUD-9 says he was charging at noon. The dock says he left at 11:42. | BREAKS_ALIBI:d |
| `c3_k_09` | Food Safety Manual, Page 7 | Drifting open near the pass: "Tomato condiments: store below 4 °C", highlighted three times, with a clamp-shaped dent | loupe | "A rule, loved a little too much." | Someone on staff is obsessed with ketchup storage temperature. | MOTIVE:d |
| `c3_k_10` | The Frosty Chest Hatch | SPUD-9's torso panel, leaking cold mist, a bottle-shaped frost outline on the door | eye | "The coldest heart in the diner has something in it." | Something very cold and bottle-shaped is inside the busboy. | CLINCHER:d |

## Red herrings (3)
- `c3_h_1` **Floating Red Blob** by Zorp's booth. → "Hot sauce. Wrong red. Do NOT let it reach your eyes."
- `c3_h_2` **Helmet Full of Red Liquid.** → "Soup of the day. Tomato. Served in a helmet because bowls are for planets."
- `c3_h_3` **Bottle in a Red Sweater.** → "Mustard, in a tiny red sweater. The Chef knitted it. We don't talk about it."

## Wild Gags (3)
- `c3_g_1` **Space Cow.** A cow in a spacesuit drifting past the big window with a "FRESH DAILY" milk crate. *Tap:* muffled moo, a slow barrel roll, and she waves a hoof.
- `c3_g_2` **Spaghetti Cowboy.** A toddler in a floating high chair lassoing passing meatballs with a strand of spaghetti. *Tap:* he ropes a meatball and a customer's toupee in one throw.
- `c3_g_3` **The Knitting Grandmas.** Three grandmas knitting on the ceiling; their drifting yarn has cocooned a businessman who is still on a phone call. *Tap:* they tug, he spins like a bobbin, the call continues.
- **Spot Gus:** outside the window in a tiny space helmet, drinking espresso through a straw, beside the Golden Feather and a card: "Protocol 7 says below four degrees. Just saying. A Friend."

## Endings
- **Right (SPUD-9):** "BUSTED! SPUD-9 confesses in 0.3 seconds: 'KETCHUP WAS TWO DEGREES TOO WARM. I REGRET NOTHING. BEEP.' The critic awards five stars, for food safety."
- **Wrong, Flo:** "You accuse Flo. She pours coffee into your hat and docks your tips. You don't even work here."
- **Wrong, Zorp:** "You accuse Zorp. He files a complaint with the Galactic Tourism Board. Earth drops to two stars."
- **Wrong, Chef:** "You accuse the Chef. He flips you like a patty. You do not come down."

## Image-generator briefs
- **Base plate `{PALETTE}`:** "deep indigo and neon pink with cyan and ketchup-red accents". Subject: "interior of a retro chrome 1950s diner on a space station in zero gravity, checkerboard floor, red booths, long counter with stools, open kitchen pass with grill, jukebox mounted on the ceiling, big panoramic window showing stars and a ringed planet, a glass display dome above the counter, a robot charging dock in the corner, a large wall lever, food and cutlery drifting in mid-air".
- **UV marks:** "square glowing bootprints walking across the ceiling, two clamp-shaped frosty glowing marks on a glass dome".

---

# CASE 4 — "The Glitter-Pen Decree" (difficulty 3/5)

- **Setting:** Ye Olde Pepperwick Faire: jousting ring, turkey-leg stand, maypole, mud pit, fortune-teller's tent, scribe's booth, and a "time machine" that is plainly a portable toilet wrapped in fairy lights.
- **Palette:** forest green + heraldic red, accent gold and a purple wizard glow. Hero light: lantern strings over the feast table. Chroma for sprites: magenta.
- **Hook:** "A '600-year-old' royal decree just handed the whole faire to a new owner. Shame it's signed in glitter gel pen."
- **Premise:** At the opening feast a herald unrolled an "ancient" decree, freshly "discovered" under the maypole, granting the faire grounds to "the bearer of this scroll". Old Queen Marge (retired dentist, beloved owner) loses everything at sundown unless Pip proves the forgery and names the forger.
- **Crime mechanics (truth):** written in purple glitter gel pen on a souvenir scroll, aged with chamomile tea, sealed with a soda bottle cap, then buried in a sandwich bag last week.
- **Culprit:** `c4_s_c` "Chrono" Kyle.

## Suspects

| ID | Name and silhouette | Alibi | Tell |
|---|---|---|---|
| `c4_s_a` | **Sir Reginald Clanksworth.** Knight in armour three sizes too big, visor rusted shut, riding a hobby horse. | "I WAS JOUSTING." (it echoes) | His gauntlets have been stuck on since 2019. |
| `c4_s_b` | **Merlinda the Mystical.** Fortune teller in a star hat taller than she is; her crystal ball is a snow globe. | "I foresaw the crime, so I stayed in my tent." | Sells "ancient" blank scrolls she stains herself. |
| `c4_s_c` | **"Chrono" Kyle.** Self-declared time traveller: silver jumpsuit over a doublet, colander helmet with antennae, moon boots. | "I wasn't even in this century at the time." | Keeps using modern words and correcting himself. |
| `c4_s_d` | **Bartholomew Quillfeather.** Royal Scribe. Tiny man, quill three times his height, ink to the elbows. | "At my desk, lettering the menu. For nine hours." | The only real calligrapher here. Allergic to glitter. |

### Interrogations
- **Sir Reginald:** "I HAVE NOT SEEN MY OWN HANDS SINCE 2019."
  - A ★ "Sign your name for me." → *(draws a wobbly X, snaps the pen)* *Bonus Fact: Sir Reginald cannot write.*
  - B "Why a hobby horse?" → "THE REAL ONES KEPT WINNING."
- **Merlinda:** "I foresaw this conversation. You were taller."
  - A ★ "Who buys your blank scrolls?" → "One sold this month. He paid in 'future coins'. They were arcade tokens." *Bonus Fact: points to clue `c4_k_06`.*
  - B "Read my fortune." → "You will tap something that is not a clue. Soon."
- **Chrono Kyle:** "Technically I can't be guilty. I was six hundred years away."
  - A ★ "What was it like back then?" → "Great wifi. I mean, great… wind. Fields. Wind fields." *Bonus Fact: Kyle has never left this century.*
  - B "Can I see inside the time machine?" → "No! It's occupied. For the next six hundred years."
- **Bartholomew:** "A forgery? In GEL PEN? I must sit down. I am sitting down. I must lie down."
  - A ★ "Could you have written it?" → "I come out in hives within ten paces of glitter. Consult the chart." *Bonus Fact: points to clue `c4_k_05`.*
  - B "Critique the handwriting." → "The i's are dotted with hearts, sir. HEARTS."

## Clues (10)

| ID | Clue | Where it hides | Tool | Mastermind riddle | Deduction Fact | Effect |
|---|---|---|---|---|---|---|
| `c4_k_01` | The Forged Decree | On the herald's lectern at the feast table, sparkling | eye | "Old words that shine far too brightly." | Written in purple glitter gel pen. Not a 600-year-old technology. | KEY |
| `c4_k_02` | The Royal Seal | The wax seal on the decree, ridged edge | loupe | "A crown? Look closer. It twists to open." | The "royal seal" was stamped with a Dragon Fizz soda bottle cap. | KEY |
| `c4_k_03` | Teabag Tag | Stuck to the back corner of the decree: "Sleepy Chamomile" | loupe | "The past was brewed, not lived." | The parchment was aged with chamomile tea. | KEY |
| `c4_k_04` | Autograph Booth of X's | Beside the jousting ring: a wall of signed portraits, every signature a wobbly X, and a sign "GAUNTLETS: STUCK" | eye | "A hundred signatures, one letter." | Sir Reginald can only sign with an X. He could not have written a decree. | CLEARS:a |
| `c4_k_05` | "No Glitter" Hives Chart | On the scribe's booth: a doctor's note, a chart of hives by glitter colour, a sign "NO GLITTER WITHIN TEN PACES" | eye | "The inkman's one enemy, listed by colour." | Bartholomew breaks out in hives near glitter. Purple is the worst. | CLEARS:d |
| `c4_k_06` | Merlinda's Ledger | Under the snow globe: coffee-ringed scrolls and a ledger line "1 blank scroll, man from the future, paid in arcade tokens" | loupe | "The seer's own book remembers who paid in play money." | Merlinda stains her scrolls with coffee, not tea. She sold one blank scroll, to "a man from the future". | CLEARS:b |
| `c4_k_07` | Maypole Dig Site | Around a fresh patch of soil under the maypole: star-tread boot prints and a glowing sandwich-bag outline | uv | "Something 'ancient' slept here for one week, in a lunch bag." | The decree was buried last week, in a sandwich bag, by someone in moon boots. | POINTS:c |
| `c4_k_08` | Sparkle Unicorn Pen Set | On the time machine's little window ledge: a twelve-pack with the purple slot empty | eye | "Eleven colours stand in line. One has gone back in time." | A glitter pen set with only the purple missing. | POINTS:c |
| `c4_k_09` | Practice Drafts | Crumpled paper in the bin by the time machine; erased pencil shows "Draft 4: I, King Whoever, give all this to Kyle" | uv | "Four tries at history, thrown away." | Practice drafts of the decree, with Kyle's name in them. | CLINCHER:c |
| `c4_k_10` | Capless Dragon Fizz | In the time machine's cup holder: a soda bottle with no cap, and a box of Sleepy Chamomile behind it | eye | "A dragon with no hat." | The bottle whose cap made the seal, and the tea that aged the scroll, are in the time machine. | POINTS:c |

## Red herrings (3)
- `c4_h_1` **Sword in the Stone.** A price tag flips up. → "Excalibur. $19.99. Clearance aisle."
- `c4_h_2` **Hooded Monk Writing Furiously.** → "Sudoku. Expert level. Brother Tobias must not be disturbed."
- `c4_h_3` **Spilled Purple "Ink".** → "Grape slushie. Sticky, sparkly, innocent."

## Wild Gags (3)
- `c4_g_1` **Knight vs. Sprinkler.** A knight duelling a lawn sprinkler as if it were a hydra, a little rustier with every pass. *Tap:* the sprinkler wins; he squeaks to a halt mid-swing and a squire sighs and fetches the oil can.
- `c4_g_2` **The Divorced Dragon.** A two-person dragon costume whose front and back halves are arguing and walking in opposite directions. *Tap:* it rips; the back half strolls off alone, tail still wagging.
- `c4_g_3` **Trebuchet Pizza.** A delivery rider on a scooter loads pizzas into a trebuchet aimed at the royal table. *Tap:* it fires, and each slice lands on a different plate. "Ding!"
- **Spot Gus:** on top of the maypole in a tiny jester hat, beside the Golden Feather and a card: "History is whatever's written down. Got a pen? A Friend."

## Endings
- **Right (Kyle):** "BUSTED! Kyle admits he has never left this century, or this car park. The time machine is impounded. And flushed."
- **Wrong, Sir Reginald:** "You accuse Sir Reginald. He demands a duel, can't open his visor, and jousts a hot-dog cart."
- **Wrong, Merlinda:** "You accuse Merlinda. She predicted you'd get it wrong. She's already printed the T-shirt."
- **Wrong, Bartholomew:** "You accuse the Scribe. He files a forty-page complaint in flawless calligraphy. You have to admit, it's gorgeous."

## Image-generator briefs
- **Base plate `{PALETTE}`:** "forest green and heraldic red with gold accents and a soft purple glow". Subject: "bustling renaissance faire in a forest clearing, long feast table with a wooden lectern under strings of lanterns, small jousting ring with hay targets, striped maypole, fortune teller's starry tent, tiny scribe's booth with a huge quill, turkey-leg stand, mud pit, trebuchet, a portable toilet cabin wrapped in fairy lights with antennae on top, bunting and banners with blank shields".
- **UV marks:** "star-patterned glowing bootprints around a patch of soil beneath a maypole, a glowing rectangular bag outline, glowing pencil lines on crumpled papers in a bin".

---

# CASE 5 — "The Royal Wedding Cake Kaboom" (difficulty 4/5)

- **Setting:** the garden pavilion of Fluffenstein Palace, one minute after a nine-tier wedding cake detonated. Every guest, hedge, swan and tuba is coated in frosting. A crater of sponge sits where the cake stood.
- **Palette:** pastel pink + mint green, accent gold; frosting white is the "splat" texture across the whole plate. Hero light: crystal chandelier in the pavilion. Chroma for sprites: green.
- **Hook:** "Nine tiers. Four hundred guests. One enormous KABOOM. Somebody rigged the royal wedding cake, and everyone is wearing the evidence."
- **Premise:** As Princess Petunia and Prince Gary lowered the knife, the cake burst in a harmless, delicious shockwave. The ceremony is postponed for exactly one hour while the palace is hosed down. Pip has that hour.
- **Crime mechanics (truth):** a party-shop confetti cannon was slipped into tier three during a "private inspection" and fired by remote. One person ducked before it went off.
- **Culprit:** `c5_s_d` Prince Gary, the groom. Motive: he had not finished writing his vows and needed one more hour.

## Suspects

| ID | Name and silhouette | Alibi | Tell |
|---|---|---|---|
| `c5_s_a` | **Baroness Hildegard von Sniff.** Mother of the groom. A hat carrying an entire stuffed swan, a lorgnette, a permanent sniff. | "I was disapproving from the front row." | The only guest without a speck of frosting on her. |
| `c5_s_b` | **Chef Pierre Flambeau.** Royal pastry chef. Very small, moustache wider than his shoulders. | "I vas admiring my masterpiece. For ze last time, it turns out." | Would sooner explode himself than a cake. |
| `c5_s_c` | **Duke Monty Sparkle.** The bride's ex and owner of Sparkle Pyrotechnics. Sequin suit, hair shaped like a rocket. | "I've moved on. Completely. Ask anyone I've told." | Fireworks tycoon who wears earmuffs. |
| `c5_s_d` | **Prince Gary.** The groom. Sash, too many medals, a sword he keeps tripping over, pockets bulging with cue cards. | "I was right there! About to be married! Terrible timing!" | Keeps asking people for rhymes. |

### Interrogations
- **Baroness:** "I disapprove of this wedding, this cake, and your coat."
  - A ★ "You're the only clean guest here." → "I open my umbrella at every public gathering. People sneeze." *Bonus Fact: points to clue `c5_k_03`.*
  - B "Lovely swan." → "His name is Gerald and he is better company than you."
- **Chef Pierre:** "Nine months I build her. Nine seconds she is gone. I am ze widow of a cake."
  - A ★ "Who touched the cake besides you?" → "Only ze groom's party. A 'private inspection' at 11:40. I thought: how romantic!" *Bonus Fact: points to clue `c5_k_04`.*
  - B "Can you rebuild it in an hour?" → "Bring me four hundred eggs and do not speak."
- **Duke Monty:** "Yes, I'm the ex. Yes, I sell fireworks. Yes, I see how this looks."
  - A ★ "Show me your inventory." → "Two hundred rockets, two hundred accounted for. Also I'm terrified of bangs. I sell them. I don't hear them." *Bonus Fact: points to clue `c5_k_05`.*
  - B "Still in love with the Princess?" → "I'm seeing a duchess. You wouldn't know her. She goes to a different palace."
- **Prince Gary:** "What a dreadful, unforeseeable delay! Quick, what rhymes with 'Petunia'?"
  - A ★ "Read me your vows." → "They're memorised. In my heart. Where paper cannot go." *Bonus Fact: the groom cannot produce his vows.*
  - B "You ducked very fast." → "Royal reflexes. We're bred for it."

## Clues (10)

| ID | Clue | Where it hides | Tool | Mastermind riddle | Deduction Fact | Effect |
|---|---|---|---|---|---|---|
| `c5_k_01` | Confetti Cannon | In the sponge crater, half buried in tier three, price sticker still on | eye | "The heart of the cake was never cake." | The cake was rigged with a party-shop confetti cannon, not a firework. | KEY |
| `c5_k_02` | The Clean Shadow | On the back wall of the pavilion: frosting everywhere except one crouching outline behind the altar plinth | uv | "Everyone wore the cake but one, who bowed before it spoke." | One person took cover before the blast. They knew it was coming. | KEY |
| `c5_k_03` | The Sneeze Umbrella | Open beside the Baroness's chair, coated on top, engraved handle, a tally tag reading "Event No. 212" | eye | "A roof she carries to keep the public off." | The Baroness opens her umbrella at every event. That is why she is clean. | CLEARS:a |
| `c5_k_04` | The Tear-Stained Blueprint | Pinned in the catering tent: nine months of notes, and a line "11:40, cake released to GROOM'S PARTY for inspection" | loupe | "A love letter in nine layers, with one cold line." | The Chef guarded the cake all morning until the groom's party asked for a private look at 11:40. | CLEARS:b |
| `c5_k_05` | Fireworks Inventory Crate | Behind the hedge: numbered rockets, a clipboard "200 / 200", earmuffs and an "I ♥ QUIET" badge on top | loupe | "Two hundred sleeping dragons, every one at home." | All two hundred of Monty's fireworks are accounted for, and he is scared of bangs. | CLEARS:c |
| `c5_k_06` | The Key Fob | In the grass under a dropped bouquet: a car key with a taped-on extra button labelled "CAKE", tag "GARY 1" | eye | "It opens a carriage. And, today, a dessert." | The trigger was a car key fob. The tag reads GARY 1. | POINTS:d |
| `c5_k_07` | Unfinished Vow Cards | Tucked into the altar flowers: "Petunia, you are like a… (TODO)" and "something about her eyes??" | loupe | "Promises with holes in them." | The groom's vows are unfinished. | MOTIVE:d |
| `c5_k_08` | Fresh Ink Trail | Inky fingerprints from the altar to the hedge-maze gazebo, where a pen and a thesaurus sit | uv | "Blue fingers ran to a quiet place to find the right words." | Someone has been writing frantically in the gazebo since the explosion. | POINTS:d |
| `c5_k_09` | Party Shop Receipt | Sticking out of a monogrammed "G" top hat on the gift table: "1 confetti cannon XL, 1 rhyming dictionary" | eye | "A shopping list for chaos and poetry." | One buyer purchased the cannon and a rhyming dictionary together. | POINTS:d |
| `c5_k_10` | The Burst Photo | The wedding photographer's camera on its tripod, screen frozen on the frame before the blast | eye | "One frame early, one guest already knows." | Half a second before the kaboom, exactly one person is ducking with fingers in his ears: the groom. | CLINCHER:d |

## Red herrings (3)
- `c5_h_1` **Ticking Gift Box.** A cuckoo pops out. → "A cuckoo clock. From Aunt Gertrude. It's the fourth one."
- `c5_h_2` **Big Red Rocket Labelled "DO NOT LIGHT".** → "A piñata. Full of smaller, quieter piñatas."
- `c5_h_3` **Red Wire in the Flowers.** → "Liquorice. Somebody's been snacking in the hydrangeas."

## Wild Gags (3)
- `c5_g_1` **Gerald's Admirer.** A real swan is courting the stuffed swan on the Baroness's hat, following her everywhere with a fish as a gift. *Tap:* the real swan honks a serenade, the hat swan tips over, the real swan faints.
- `c5_g_2` **The Frosted Guard.** A royal guard who is forbidden to move is entirely encased in frosting like a snowman while a corgi licks him clean from the boots up. *Tap:* one eye twitches; the corgi burps.
- `c5_g_3` **The Underwater Quartet.** The string quartet was blown into the fountain and is still playing, with snorkels; bubbles rise in tune. *Tap:* a bubble pops on a note, the cellist surfaces, gasps, and dives back down.
- **Spot Gus:** on the one surviving cake tier in a tiny bow tie, pecking frosting, beside the Golden Feather and a card: "Need more time? Make some. A Friend."

## Endings
- **Right (Prince Gary):** "BUSTED! Prince Gary detonated a nine-tier cake to buy one hour to finish his vows. The Princess reads them. They're terrible. She marries him anyway. The kaboom was the best part."
- **Wrong, Baroness:** "You accuse the Baroness. She has you removed. By swan."
- **Wrong, Chef:** "You accuse the Chef. He weeps. The meringue weeps. You have made a meringue cry."
- **Wrong, Monty:** "You accuse Monty. He faints at the word 'bang'. You have to carry him to the car."

## Image-generator briefs
- **Base plate `{PALETTE}`:** "pastel pink and mint green with gold accents, everything splattered with white frosting". Subject: "royal palace garden wedding with an open white pavilion and crystal chandelier, flower-covered altar, a large crater of sponge cake and collapsed cake tiers on a round table, rows of gilded chairs, gift table stacked with presents and a top hat, catering tent, marble fountain, tall hedge maze with a small gazebo, a camera on a tripod, swans on the lawn, thick white frosting splats on hedges, columns and lawn".
- **UV marks:** "a clean crouching human-shaped outline on a frosting-covered wall, a trail of glowing blue ink fingerprints leading across the lawn into a hedge maze".

---

# CASE 6 — "The Lucky Kraken Jackpot" (finale, difficulty 5/5)

> **Deliberate change from the brief:** "Submarine Casino" is re-skinned as a **Submarine Arcade**. PEGI treats simulated gambling very strictly, and chips, slot machines and card tables on screen could push the rating far above PEGI 12. Prize tickets, claw machines and whack-a-crab keep the neon, the octopus and the heist with none of that risk. If the team wants the casino look back, get a ratings check first.

- **Setting:** The Lucky Kraken, a brass submarine converted into a deep-sea arcade: claw machines, skee-ball lanes, Whack-a-Crab, a towering prize wall, and a glass Ticket Vault tube under a blinking jackpot marquee. Fish watch through the portholes.
- **Palette:** deep teal + brass, accent neon magenta. Hero light: the jackpot marquee. Chroma for sprites: green.
- **Hook:** "One million prize tickets vanished three hundred metres underwater. The prime suspect has eight arms and an alibi for every one of them."
- **Premise:** During the 9 PM "Bubble Hour" the Ticket Vault was drained of one million tickets, exactly the price of the grand prize: the World's Largest Plush Narwhal. Regulations say the sub cannot surface until the tickets are found.
- **Crime mechanics (truth):** the tickets left through a 12 cm vent at the top of the vault, carried out a beakful at a time by someone very small, and were woven into a nest inside the torpedo tube.
- **Culprit:** `c6_s_d` "???", revealed as **Gus the Pigeon**, the agency's own coffee courier and the hand (wing) behind all five earlier cases.
- **Finale mechanic:** the fourth suspect card shows a "???" silhouette from the start and cannot be accused. It unlocks when `c6_k_07` plus either `c6_k_08` or `c6_k_10` is found. The card flips to Gus with a record-scratch.

## Suspects

| ID | Name and silhouette | Alibi | Tell |
|---|---|---|---|
| `c6_s_a` | **Octavio Inkwell.** Octopus prize-counter attendant in a bow tie and green visor, every arm doing a different job. | "I was busy. All of me was busy." | Inks when nervous. He is always nervous. |
| `c6_s_b` | **Admiral Agatha Periscope.** Owner and captain. A bicorn hat with a working periscope through it, epaulette fringe to the floor. | "A captain does not leave her wheel." | Logs everything, every two minutes. |
| `c6_s_c` | **"High-Score" Hank Tiltman.** Arcade champion in a tracksuit, wrist braces, a bum bag overflowing with tickets, a mullet shaped like a joystick. | "I was mid-streak on Whack-a-Crab. You don't walk away from a streak." | Wants the narwhal more than anyone alive. |
| `c6_s_d` | **???** A small, round, blacked-out silhouette. | — | — |

### Interrogations
- **Octavio:** "I didn't do it!" *(puff of ink)*
  - A ★ "Account for every arm." → "Counting, stamping, sweeping, high-fiving, restocking, dusting, waving, and one holding my timecards. Check them!" *Bonus Fact: points to clue `c6_k_02`.*
  - B "You're inking." → "It's a medical condition. It's called 'being asked questions'."
- **Admiral Periscope:** "A captain barely blinks."
  - A ★ "Prove you stayed at the helm." → "I log every course correction. Every two minutes. In ink. In duplicate." *Bonus Fact: points to clue `c6_k_05`.*
  - B "Is that a periscope in your hat?" → "It's a hat on my periscope."
- **Hank:** "Eight hundred and forty-seven. In a row. You don't even breathe."
  - A ★ "Prove it." → "The machine prints a tape. Time-stamped. I've framed the last six." *Bonus Fact: points to clue `c6_k_04`.*
  - B "Why a million tickets?" → "The narwhal. Obviously the narwhal. Everybody wants the narwhal."
- **Gus (after unlock):** "Coo."
  - A ★ "Where were you during Bubble Hour?" → *(slides a very small espresso across the table)* *Bonus Fact: Gus tried to bribe a detective with a tiny coffee.*
  - B "Who delivered all six case files?" → *(Gus looks directly at the camera.)*

## Clues (10)

| ID | Clue | Where it hides | Tool | Mastermind riddle | Deduction Fact | Effect |
|---|---|---|---|---|---|---|
| `c6_k_01` | The Empty Ticket Vault | Centre of the room: a glass tube with one open vent at the top, 12 cm wide | eye | "A million left by a door no wider than a grapefruit." | The tickets went out through a 12 cm vent. Only something boneless, or something very small, fits. | KEY |
| `c6_k_02` | Eight Timecards | Fanned out on the prize counter, one per arm, each punched 9:00–9:15 ("Arm 3: stamping", "Arm 7: high-fives") | loupe | "Eight little cards say eight hands were honest." | All eight of Octavio's arms were clocked in on the shop floor during Bubble Hour. | CLEARS:a |
| `c6_k_03` | Vault Under Blacklight | Inside the glass tube: no ink anywhere, but tiny three-toed footprints all over the base | uv | "No ink where a nervous thief would leak. Only little forks." | No ink in the vault. Instead: tiny three-toed footprints. | KEY |
| `c6_k_04` | Whack-a-Crab Score Tape | Curling out of the machine: an unbroken 847-hit streak, 8:55–9:20, initials HNK | loupe | "A paper ribbon that proves a man never looked away." | Hank's streak ran unbroken across the whole theft. | CLEARS:c |
| `c6_k_05` | The Helm Log | Open on a stand by the ship's wheel: entries every two minutes, a tea ring on each page | eye | "A diary with nothing to hide and far too much to say." | Course corrections were logged every two minutes. The Admiral never left the wheel. | CLEARS:b |
| `c6_k_06` | Sunflower Seed Trail | Along the top of a ceiling pipe from the vault vent toward the torpedo tube | eye | "The thief brought snacks, and dropped them." | The thief eats sunflower seeds, and travelled along the ceiling pipes. | KEY |
| `c6_k_07` | The Golden Feather | Caught in the vent grille | uv | "You have seen this before. Five times." | The same golden feather was at all five earlier crime scenes. | ARC |
| `c6_k_08` | The Tiny Diving Helmet | On the prize wall among the toys: thimble-sized, beak-shaped visor, still dripping | loupe | "Armour for a head the size of a walnut." | A diving helmet for a very small head with a beak. | POINTS:d |
| `c6_k_09` | The "Helpful Tip" Carbon Copies | In the lost-and-found box: copies of five notes to Chip, Stan, SPUD-9, Kyle and Gary, each signed "A Friend" with a feather stamp and an espresso-cup ring | loupe | "Five nudges, one author, very small coffee." | Every culprit so far got a push from the same sender, who drinks extremely small coffees. | ARC |
| `c6_k_10` | The Ticket Nest | Inside the open torpedo tube: a nest woven from a million tickets, an espresso cup, and case files stamped "DELIVERED BY GUS" | eye | "A million promises, woven into a bed." | One million tickets, woven into a nest with room for one very large plush narwhal. | CLINCHER:d |

## Red herrings (3)
- `c6_h_1` **Treasure Chest in the Aquarium.** Bubbles only. → "Aquarium decoration. The fish are very proud of it."
- `c6_h_2` **Hank's Bulging Bum Bag.** → "Forty thousand tickets, earned honestly, one crab at a time."
- `c6_h_3` **Gold Bar in the Claw Machine.** → "Chocolate. Expired. Unwinnable. The claw is a lie."

## Wild Gags (3)
- `c6_g_1` **The Flossing Shark.** A shark outside a porthole using the glass as a mirror, flossing with seaweed. *Tap:* it notices you, sinks slowly out of frame in shame, then rises back wearing sunglasses.
- `c6_g_2` **The Crab Union.** The crabs inside Whack-a-Crab have unionised: one carries a picket sign with a crossed-out mallet, another has stolen the mallet. *Tap:* the crab bonks the coin slot and tickets fountain out.
- `c6_g_3` **Diver in the Claw Machine.** A full-size scuba diver is wedged inside a claw machine as a prize, patiently waiting. *Tap:* the claw lifts one flipper, drops it; he sighs a single long bubble.

## Endings
- **Right (Gus):** "BUSTED! Gus the pigeon: coffee courier, case-file carrier, criminal mastermind. Five crimes to keep you busy, one million tickets for one plush narwhal. 'Coo,' he says. It means 'worth it.'"
- **Wrong, Octavio:** "You accuse Octavio. He inks. Everywhere. The submarine is now a Dalmatian."
- **Wrong, Admiral:** "You accuse the Admiral. She assigns you to periscope polishing. It is a very long periscope."
- **Wrong, Hank:** "You accuse Hank. He challenges you to Whack-a-Crab to settle it. You lose 847 to 3."
- **Post-credits sting:** in his cell, Gus is knitting a tiny rope from ticket stubs. A postcard on the wall reads "Wish you were here: THE MOON ZOO." (Season 2 hook.)

## Image-generator briefs
- **Base plate `{PALETTE}`:** "deep teal and warm brass with neon magenta accents". Subject: "cutaway interior of a brass submarine converted into a retro arcade, riveted curved walls, round portholes with fish and seaweed outside, row of claw machines, skee-ball lanes, a whack-a-mole style cabinet with crab figures, tall prize wall of plush toys with one enormous plush narwhal at the top, central glass tube vault under a marquee of round bulbs, ship's wheel and logbook stand at one end, an open torpedo tube hatch, ceiling pipes and valves, small aquarium tank".
- **UV marks:** "tiny glowing three-toed bird footprints inside a glass tube, one glowing golden feather caught in a vent grille".
