# One Piece Leader Behavior Inventory

Generated from the exported card catalog in canonical ID order. Re-running
`bun scripts/generate-card-behavior-queue.ts leader` preserves reviewed
verified evidence and unresolved gap notes, refreshes pending timing hints, and
reconciles catalog entries.

| Canonical ID | Card                                            | Status  | Behavior or next evidence                                                |
| ------------ | ----------------------------------------------- | ------- | ------------------------------------------------------------------------ |
| EB01-001     | Kouzuki Oden                     | verified | Dynamic +1000 Counter for no-Counter included Wano Characters; DON x1 attack gate; cost-5 field gate; +1000 through own next-turn start |
| EB01-021     | Hannyabal                        | verified | End-turn optional confirmation; included Impel Down cost-2 return payment; selectable active DON add                                    |
| EB01-040     | Kyros                            | verified | Optional top-Life face-up cost; cost-0 K.O. boundary; once-per-turn legal activation                                                    |
| EB02-010     | Monkey.D.Luffy                   | verified | Nonempty all-Straw-Hat post-cost gate covers reactivation and power; chosen DON return; opponent-turn duration                            |
| EB03-001 | Nefeltari Vivi | verified | Leader-rest payment; skip debuff then selective Rush; When Attacking exclusion; turn expiry; base-cost K.O. replacement through reduced current cost; battle and effect K.O.; decline retains once-per-turn use |
| EB04-001 | Jewelry Bonney | verified | Optional top-Life result and physical identity after debuff choice; once-per-turn decline use; zero/one/two-Life opponent-turn power; first damage raises defense before next attack |
| EB05-010 | Nico Robin | verified | [whenCharacterKod, activateMain](../packages/engine/src/cards/EB05/leaders/010.test.ts) — two battle K.O.s of Wisdom Characters allow only one card from the deck to the top of Life |
| EVENT-LEADER-MONKEY-D-LUFFY | Monkey.D.Luffy | verified | Five-Life setup; all-name/type/attribute gates and targeting; Slash battle protection; identity survives negation; category restrictions remain; sealed event eligibility |
| OP01-001     | Roronoa Zoro                     | verified | DON x1 and Your Turn dynamic all-Character +1000 power                                                                                  |
| OP01-002     | Trafalgar Law                    | verified | Exactly-5 field gate; 2 DON rest; own return choice; different-color cost-5 hand play choice                                            |
| OP01-003     | Monkey.D.Luffy                   | verified | 4 DON rest; alternative included-type and cost filter; selected Character active and +1000 only                                         |
| OP01-031     | Kouzuki Oden                     | verified | Included Land of Wano hand-trash choice; 0-2 DON reactivation; once-per-turn activation                                                 |
| OP01-060     | Donquixote Doflamingo            | verified | DON x2 attack gate; 1 DON rest; public top reveal; conditional cost-4 Warlords rested play                                              |
| OP01-061     | Kaido                            | verified | Opposing battle K.O. event; own K.O. cost excluded; DON x1 and Your Turn gates; once-per-turn active DON add                                         |
| OP01-062     | Crocodile                        | verified | Event activation; DON x1 and hand-count gates; declining first draw allows second Event draw; once-per-turn limit                                                 |
| OP01-091     | King                             | verified | Dynamic Your Turn and exactly-10-DON field gates; all opposing Characters -1000 power                                                   |
| OP02-001     | Edward.Newgate                   | verified | End-of-turn automatic top-Life-to-hand movement                                                                                         |
| OP02-002     | Monkey.D.Garp                    | verified | Own Character DON attachment event; opposing cost-7 boundary choice; turn cost modifier                                                 |
| OP02-025     | Kin'emon                         | verified | At-most-1 Character gate; next paid Wano play discount includes later draws; effect-play limits and discount retained; snapshot               |
| OP02-026     | Sanji                            | verified | Hand-play provenance; no-base-effect and at-most-3 Character gates; 0-2 DON reactivation; once-per-turn limit                           |
| OP02-049     | Emporio.Ivankov                  | verified | End-of-turn empty-hand gate and automatic draw 2                                                                                        |
| OP02-071     | Magellan                         | verified | DON-return domain event; Your Turn gate; +1000 turn power and once-per-turn limit                                                       |
| OP02-072     | Zephyr                           | verified | Attack-trigger confirmation; DON -4 payment; cost-3 K.O. boundary; subsequent +1000 turn power                                          |
| OP02-093     | Smoker                           | verified | DON x1 activation; opposing cost choice; created cost-0 condition; turn cost and power expiry                                           |
| OP03-001     | Portgas.D.Ace                    | verified | Attack/attacked effects; Character-target negative; Event/Stage payment; battle expiry |
| OP03-021     | Kuro                             | verified | Three DON and two East Blue rest costs; Leader reactivation; active cost-five/six target boundary |
| OP03-022     | Arlong                           | verified | DON x2 attack gate; optional 1 DON payment; cost-4 Character-with-Trigger hand-play choice                                              |
| OP03-040     | Nami                             | verified | Post-damage optional mill; no Life-damage trigger on Character K.O.; empty-deck alternate win |
| OP03-058     | Iceburg                          | verified | Permanent cannot-attack legality; optional DON -1 and Leader-rest costs; included Galley-La cost-5 hand-play choice                     |
| OP03-076     | Rob Lucci                        | verified | Opposing battle K.O.; own K.O. cost excluded; chosen 2-card hand-trash cost; Leader reactivation; once-per-turn limit                                           |
| OP03-077     | Charlotte Linlin                 | verified | DON x2 attack gate; rest-2 and chosen hand-trash costs; post-cost Life-at-most-1 condition; optional top-deck-to-Life count             |
| OP03-099     | Charlotte Katakuri               | verified | DON gate; either-player private Life look; skip/empty Life still grants power; face-up state and order; battle expiry |
| OP04-001     | Nefeltari Vivi                   | verified | Permanent cannot-attack legality; rest-2 cost; draw before Rush target choice; just-played Character attack                             |
| OP04-019     | Donquixote Doflamingo            | verified | End-turn zero-to-two rested cost-area DON selection; attached DON excluded; zero selection leaves DON rested |
| OP04-020     | Issho                            | verified | DON x1 and Your Turn opposing cost reduction; end-turn rest-1 DON!! cost; cost-5 active target boundary                                 |
| OP04-039     | Rebecca                          | verified | Cannot attack; paid rest-one cost; six/seven hand boundary; exact Dressrosa search; declined search trashes both; once per turn |
| OP04-040     | Queen                            | verified | DON-one attack gate; combined Life/hand boundary; own cost-eight condition; choose draw or zero/one Life; opponent cost-eight excluded |
| OP04-058     | Crocodile                        | verified | Opponent-turn own-effect DON!! return provenance; optional active DON!! addition; opponent-caused negative boundary                     |
| OP05-001     | Sabo                             | verified | DON-one opponent-turn gate; battle/effect replacement; one simultaneous replacement protects both qualifying Characters |
| OP05-002     | Belo Betty                       | verified | Filtered Revolutionary Army hand-trash cost; Revolutionary Army-or-Trigger targets; multi-target this-turn power                        |
| OP05-022     | Donquixote Rosinante             | verified | Leader Blocker candidate and redirection for another card; end-turn hand threshold; Leader reactivation                                 |
| OP05-041     | Sakazuki                         | verified | Optional exact hand-trash and draw; When Attacking opposing target choice; this-turn cost reduction                                     |
| OP05-060     | Monkey.D.Luffy                   | verified | Top-Life-to-hand cost; post-colon 0-or-3+ DON condition; optional active DON addition; failed-condition cost payment                    |
| OP05-098     | Enel                             | verified | Removal-time zero-Life event; Ikoku recovery before pending effect; non-last-Life negative; JSON resume; once per turn; Double Attack timing retained |
| OP06-001     | Uta                              | verified | When Attacking optionality; filtered FILM hand-trash cost; opposing power choice; optional rested DON!! addition                        |
| OP06-020     | Hody Jones                       | verified | Leader-rest cost; opposing DON-or-cost-3 Character choice; own-effect Life-to-hand restriction                                          |
| OP06-021     | Perona                           | verified | Two projected effect branches; cost-4 rest option; selected opposing cost reduction; once-per-turn command legality                     |
| OP06-022     | Yamato                           | verified | Double Attack two-Life damage; opponent-Life boundary; 0-2 rested-DON choice; Character recipient                                       |
| OP06-042     | Vinsmoke Reiju                   | verified | Your-turn DON!! return event; Event-cost dispatch; once-per-turn draw; ready Character On Play can resolve before Leader draw at five cards                                                |
| OP06-080     | Gecko Moria                      | verified | DON x1 attack gate; rest-2 and chosen hand-trash costs; top-2 deck trash; included Thriller Bark cost-4 trash play                      |
| OP07-001     | Monkey.D.Dragon                  | verified | 0-2 physical attached-DON selection; multiple tokens from one donor; one Character recipient; once-per-turn activation                  |
| OP07-019     | Jewelry Bonney                   | verified | Opponent-attack optional confirmation; rest-1 DON cost; opposing Leader-or-Character rest choice; once-per-turn trigger                 |
| OP07-038     | Boa Hancock                      | verified | Your-turn own-effect removal provenance; at-most-5 hand gate; draw; once-per-turn trigger                                               |
| OP07-059     | Foxy                             | verified | Optional DON!! -3 attack cost; three included Foxy Pirates gate; mandatory rested Leader and independent optional Character freeze through Refresh         |
| OP07-079     | Rob Lucci                        | verified | Optional top-2 deck trash; opposing Character choice; this-turn cost reduction and expiry                                               |
| OP07-097     | Vegapunk                         | verified | Permanent cannot-attack legality; rest-1 DON!! cost; play-or-face-up-Life choice; included Egghead cost-5 filtering                     |
| OP08-001     | Tony Tony.Chopper                | verified | Animal-or-Drum Kingdom 0-3 target choice; independent 0-1 rested DON!! per recipient; saved choice |
| OP08-002     | Marco                            | verified | DON x1 activation; draw; mandatory hand choice; top-or-bottom deck choice; opposing this-turn power reduction and expiry                |
| OP08-021     | Carrot                           | verified | Included Minks gate; opposing cost-5 boundary; controller-owned optional rest target                                                    |
| OP08-057     | King                             | verified | Correct Purple/Black identity; DON!! −2 cost; branch choice; opposing −2 cost and turn expiry                                           |
| OP08-058     | Charlotte Pudding                | verified | Optional two-top-Life face-up cost; 0–1 rested DON!! choice and addition                                                                |
| OP08-098     | Kalgara                          | verified | DON!! x1 gate; DON!!-field affordability; included Shandian Warrior hand play; dependent top-Life-to-hand                               |
| OP09-001     | Shanks                           | verified | Optional opponent-attack response; declined first trigger preserves once-per-turn use; opposing −1000 power choice                      |
| OP09-022     | Lim                              | verified | Player-wide rested entry for direct/effect plays; rest-3 DON!! cost; rested DON!! add; included ODYSSEY cost-5 hand play                |
| OP09-042     | Buggy                            | verified | Rest-5 DON!! plus chosen hand-trash costs; included Cross Guild hand-play mapping without printed cost cap                              |
| OP09-061     | Monkey.D.Luffy                   | verified | Dynamic attached-DON cost aura; simultaneous versus separate DON returns; independent active/rested ramp; Black Maria end-turn return |
| OP09-062     | Nico Robin                       | verified | Executable-Trigger hand-cost candidates; rested DON!! choice; Banish Life-to-trash without Trigger                                      |
| OP09-081     | Marshall.D.Teach                 | verified | Own and opposing On Play negation; indirect Life Trigger On Play suppression; combined When Attacking still works; expiry and optional decline |
| OP10-001     | Smoker                           | verified | 7000-power field gate; 0–2 DON!! reactivation; opponent-turn Navy-or-Punk Hazard power                                                  |
| OP10-002     | Caesar Clown                     | verified | DON!! x2 attack gate; included Punk Hazard cost-2 return choice; opposing power-4000 K.O. target                                        |
| OP10-003     | Sugar                            | verified | Counter Event activation reacts despite declined optional hand cost; Event Life Trigger does not activate an Event |
| OP10-022     | Trafalgar Law                    | verified | Returned Character cost threshold, ineligible payment rejection, and wrong Life reveal returned face-down |
| OP10-042     | Usopp                            | verified | Continuous cost FAQ: Tsuru to two, Kaku to zero, turn-player Issho before Usopp; opposing removal and battle KO draw |
| OP10-099     | Eustass"Captain"Kid              | verified | Already face-up top Life cannot pay even with face-down bottom Life; independent ready and Blocker grant |
| OP11-001     | Koby                             | verified | Dynamic SWORD Rush: Character; opposing effect K.O. replacement; Navy/base-power boundary; exact three-trash bottom-deck payment        |
| OP11-021     | Jinbe                            | verified | End-turn hand-at-most-6 gate; alternative included Fish-Man/Merfolk choice; Character and DON!! reactivation                            |
| OP11-022     | Shirahoshi                       | verified | Permanent cannot-attack legality; DON!! plus face-up-Life costs; Megalo-or-included-Neptunian choice; dynamic DON!! cost cap            |
| OP11-040     | Monkey.D.Luffy                   | verified | Start-turn optional search before draw; at-least-8 DON!! gate; included Straw Hat choice; remainder order and top-or-bottom routing     |
| OP11-041     | Nami                             | verified | Your-turn Life-removal draw with post-trigger hand gate; opponent-attack DON!! gate; hand-trash cost; turn power                        |
| OP11-062     | Charlotte Katakuri               | verified | Automatic DON!! −1 payment; private opposing top-deck look; battle power; shared once-per-turn family                                   |
| OP12-001     | Silvers Rayleigh                 | verified | Cost-5 deck exclusion; public two-Event reveal cost without movement; low-base-power choice and turn boost                              |
| OP12-020     | Roronoa Zoro                     | verified | DON!! x3 and completed Character-battle gate; Leader reactivation; scoped low-base-cost Character attack exclusion                      |
| OP12-040     | Kuzan                            | verified | Navy-effect provenance; grouped hand-trash amount; reaction after originating effect; matching draw count                               |
| OP12-041     | Sanji                            | verified | DON!! return cost; Main-only Event activation without printed cost; Counter/Trigger-only exclusion, saved invalid retry and zero selection; Event resolution/trash; rested DON!! addition on attack              |
| OP12-061     | Donquixote Rosinante             | verified | Next paid named Law discount includes later draws; normal card cost retained; snapshot; paid Life battle-K.O. replacement                                                   |
| OP12-081     | Koala                            | verified | Leader-attack draw; base-cost-8 direct play and Character-area effect-play reactions; shared once per turn                              |
| OP13-001     | Monkey.D.Luffy                   | verified | Opponent-attack active-DON!! gate; variable DON!! rest count; proportional Leader power                                                 |
| OP13-002     | Portgas.D.Ace                    | verified | Opponent-attack power reduction; Life Trigger before damage reaction draw; qualifying Character K.O. branch                             |
| OP13-003     | Gol.D.Roger                      | verified | Pre-placement DON!!-field gate; DON!!-Phase Leader attachment; dynamic 9-DON!! power boundary                                           |
| OP13-004     | Sabo                             | verified | Dynamic Life-4 Leader power; DON!! x1 plus cost-8 field gate; Leader-and-Character power                                                |
| OP13-079 | Imu | verified | Event deck restriction; optional Stage search before opening hands; chooser-first startup order; alternative field-or-hand trash activation |
| OP13-100     | Jewelry Bonney                   | verified | Optional Trigger-Character play reaction; 0–2 rested-DON!! count; Leader-or-Character recipient                                         |
| OP14-001     | Trafalgar Law                    | verified | Exact Supernovas or Heart Pirates candidates; two-Character base-power swap survives partner removal; DON!! modifier preservation and expiry             |
| OP14-020     | Dracule Mihawk                   | verified | Opposing Slash permanent power; selectable card-rest cost; post-cost cost-5 gate controls both 0–3 reactivation and Character play restriction          |
| OP14-040 | Jinbe | verified | Filtered hand-trash cost; alternative Fish-Man/Merfolk recipient mapping; 0–2 rested DON!! transfer |
| OP14-041 | Boa Hancock | verified | Opponent-turn effect-play draw; DON!! x1; qualifying Kuja base-power-5000 battle K.O.; opposing Life removal |
| OP14-060 | Donquixote Doflamingo | verified | Opponent-attack optional payment; DON!! return; Leader-or-Donquixote target mapping; live battle retarget |
| OP14-079 | Crocodile | verified | Filtered Character K.O. cost; 0–1 cost reduction; optional top-deck trash; own-effect field-removal prohibition |
| OP14-080 | Gecko Moria | verified | Filtered Character K.O. cost; field-wide turn power; attack hand-trash cost; optional top-deck-to-Life |
| OP15-001 | Krieg | verified | Opponent-turn East Blue debuff requires own Character; attached-DON rest selection and paid-zero once-per-turn use |
| OP15-002 | Lucy | verified | Event-or-Stage discard on either attack; power expires with battle; paid Event activation gate excludes Life Trigger activation |
| OP15-022 | Brook | verified | Partial deck trash and empty-deck reactivation; deferred defeat persists through saved state and deck refill |
| OP15-039 | Rebecca | verified | Leader cannot attack; optional rest/return cost; returned physical Dressrosa Character can be played again |
| OP15-058 | Enel | verified | Six-DON deck and first-turn boundary; independently skip additions and still assign existing rested DON; once per turn |
| OP15-098 | Monkey.D.Luffy | verified | Simultaneous qualifying Sky Island removals share one Life payment; saved accept/decline, battle and zero-Life boundaries |
| OP16-001 | Portgas.D.Ace | verified | Shared 8000-power threshold for named Luffy or inclusive Whitebeard Character; actual Rush and saved parser-generated choice |
| OP16-022 | Monkey.D.Luffy | verified | At least one Character and distinct-name DON activation; empty-field rejection |
| OP16-041 | Buggy | verified | Impel Down effect removal from either player can trigger hand play; full-field rule trash cannot |
| OP16-060 | Sengoku | verified | Return only active DON; partial one/two Admiral plays resolve with printed power and removal handling |
| OP16-079 | Yamato | verified | Land of Wano trash-play Rush remains bound to played card after effect negation; existing effect-turn proofs |
| OP16-080 | Marshall.D.Teach | verified | Trigger-card cost redirection changes actual attack target; Character Trigger resolution and opponent attack history |
| OP17-001 | Edward.Newgate | verified | Empty hand cannot pay opponent-attack boost; existing paid battle protection |
| OP17-020 | Shanks | verified | Empty hand permits the alternative one-DON rest; printed freeze persists |
| OP17-039 | Rocks.D.Xebec | verified | Top-card reveal/draw and nonmatching card retained face-down at deck top |
| OP17-058 | Kaido | verified | Declining first attack preserves later once-per-turn activation |
| OP17-079 | Monkey.D.Luffy | verified | External Blocker survives recipient negation while eligible; source negation and loss of own cost increase remove grant |
| OP17-099 | Charlotte Linlin | verified | Controller selects opposing hand card privately; opponent chooses branch; empty hand still permits zero or one Life addition |
| OP18-001 | Karoo | verified | [whenCharacterKod, permanent](../packages/engine/src/cards/OP18/leaders/001.test.ts) — only Characters with both types get the power bonus and can attack on play |
| OP18-021 | Franky | verified | [activateMain, permanent](../packages/engine/src/cards/OP18/leaders/021.test.ts) — a Stage in hand can Counter for 3000 without paying its play cost |
| OP18-022 | Monkey.D.Luffy | verified | [whenAttacking](../packages/engine/src/cards/OP18/leaders/022.test.ts) — three given DON!! let Luffy attack twice but skip exactly the next Refresh |
| OP18-041 | Ms. All Sunday | verified | [whenCharacterKod](../packages/engine/src/cards/OP18/leaders/041.test.ts) — a Former Baroque Works Character at 3000 base power triggers a mandatory draw and opponent's discard |
| OP18-060 | Saint Gunko | verified | [whenYouPlayCharacter, activateMain](../packages/engine/src/cards/OP18/leaders/060.test.ts) — a Character played from trash draws two before the discard and leaves the separate Main effect available |
| OP18-079 | Spandam | verified | [activateMain](../packages/engine/src/cards/OP18/leaders/079.test.ts) — rests two DON!! and Spandam, then trashes a CP card and places the top deck card on Life |
| P-011 | Uta | verified | Optional rest-DON cost, OPT, no-base-effect filter, power expiry and Trigger-only exclusion |
| P-047 | Monkey.D.Luffy | verified | Leader attack draw at own attached-DON and hand-size thresholds; other-recipient DON negative |
| P-076 | Sakazuki | verified | Exact Navy hand cost, opposing cost reduction, decline, paid zero selection, OPT and expiry |
| P-086 | Trafalgar Law | verified | Ordered DON-return then live-power Character deck payment; saved and invalid choices, attachment cleanup, filtered hand play, partial-payment failure and payable OPT retry |
| P-117 | Nami | verified | Exact East Blue full-deck validation; DON-gated damage mill, optional decline and empty-deck victory |
| PRB01-001 | Sanji | verified | No-On-Play and cost-8 candidate boundary; granted Rush; same-turn public Character attack |
| ST01-001     | Monkey.D.Luffy                   | verified | Direct 0–1 rested-DON!! choice; Leader-or-Character recipient mapping; attachment and power                                             |
| ST02-001 | Eustass"Captain"Kid | verified | Three-DON and hand-trash costs; second attack and once-per-turn limit |
| ST03-001 | Crocodile | verified | Optional DON minus four; either-owner cost-five return and decline preserves use |
| ST04-001 | Kaido | verified | Optional DON minus seven Life trash; decline and zero-Life boundary |
| ST05-001 | Shanks | verified | DON minus three boosts own FILM Characters only; duration and decline |
| ST06-001 | Sakazuki | verified | Three-DON and hand-trash costs for cost-zero K.O.; once per turn and decline |
| ST07-001 | Charlotte Linlin | verified | DON gate and Life payment before two-Life threshold; hand-to-Life choice, decline and empty-Life boundary |
| ST08-001 | Monkey.D.Luffy | verified | Separate rested-DON choices for simultaneous KOs on both fields; battle-KO zero choice and opponent-turn exclusion |
| ST09-001 | Yamato | verified | DON and two-Life power gates on both turns; Double Attack still deals its second damage after the Life threshold changes |
| ST10-001 | Trafalgar Law | verified | DON minus three cost; optional opponent power-threshold bottom-deck removal; independent hand cost-four play; once per turn and declined cost |
| ST10-002 | Monkey.D.Luffy | verified | Main adds active DON at zero or eight total; attached DON counts; once per turn; zero choice and seven-DON rejection |
| ST10-003 | Eustass"Captain"Kid | verified | Own-turn four-Life power penalty; optional attack DON return; turn-long power and expiry; declined payment at three Life |
| ST11-001 | Uta | verified | DON-gated public top reveal; FILM add or decline; exact revealed card bottomed when not added; reactivation cannot bypass once per turn; next-turn reset |
| ST12-001 | Roronoa Zoro & Sanji | verified | DON-gated paid Character return; live-power 7000/8000 reactivation boundary; declined cost; once-per-turn limit after real Leader reactivation |
| ST13-001 | Sabo | verified | DON gate; current-power and cost payment filters; chosen Character enters public face-up Life; turn-spanning power; declined cost; once per turn |
| ST13-002 | Portgas.D.Ace | verified | DON-two exact-cost-five Character search; public face-up Life placement; ordered remainder; zero choice; end-turn trash includes all face-up Life but preserves face-down Life |
| ST13-003 | Monkey.D.Luffy | verified | DON-two discard precedes zero-Life condition; hand and trash exact-cost-five selection; face-up placement; zero selection; declined payment; damage replacement suppresses Trigger |
| ST14-001 | Monkey.D.Luffy | verified | Field-only cost aura, DON gate, both-turn power and immediate loss after qualifying Character removal |
| ST21-001 | Monkey.D.Luffy | verified | one/two rested DON to one Character, excludes Leader, attached-DON activation gate, named zero-grant decline, once-per-turn retry rejection |
| ST22-001 | Ace & Newgate | verified | Revealed payment retains physical identity through draw; automatic and chosen payment; saved prompt; inclusive trait filter; declined cost and once per turn |
| ST29-001 | Monkey.D.Luffy | verified | Leader attacks draw then discard at Life one or two; Life three and Character attacks excluded |
| ST30-001 | Luffy & Ace | verified | Own base-power threshold reduces Leader; opponent-turn exact Ace/Luffy aura excludes combined Leader name and unrelated cards |
| ST37-001 | Monkey.D.Luffy | verified | [whenAttacking](../packages/engine/src/cards/ST37/leaders/001.test.ts) — a full Alabasta deck can include multiple types but cannot include one off-type card |
| ST38-001 | Mr.0(Crocodile) | verified | [whenAttacking, activateMain](../packages/engine/src/cards/ST38/leaders/001.test.ts) — trashes one hand card before drawing on attack |

## Progress

- Canonical leaders: 153.
- Verified: 153.
- Structured pending: 0.
- Printed but unstructured: 0.
- Canonical vanilla awaiting the parameterized invariant: 0.
