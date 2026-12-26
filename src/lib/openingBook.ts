export type OpeningCategory = 'official' | 'gambit' | 'viral' | 'trap';
export type OpeningSide = 'white' | 'black' | 'both';

export interface OpeningEntry {
  id: string;
  name: string;
  category: OpeningCategory;
  side: OpeningSide;
  moves: string[];
  description: string;
  counterTip: string;
}

type CompactOpening = [
  id: string,
  name: string,
  category: OpeningCategory,
  side: OpeningSide,
  line: string,
  description: string,
  counterTip: string,
];

const COMPACT_OPENINGS: CompactOpening[] = [
  // ================= WHITE 1.e4 — RUY LOPEZ =================
  ['ruy-morphy', 'Ruy Lopez: Morphy Defense', 'official', 'both', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O', 'Classical Spanish main line putting sustained pressure on e5 and the c6 knight.', 'Fight the center with Be7, d6, or open lines with Nxe4.'],
  ['ruy-berlin', 'Ruy Lopez: Berlin Defense', 'official', 'black', 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8', 'Ultra-solid Berlin endgame famed for neutralizing White initiatives.', 'Maintain bishop-pair discipline and activate the king quickly.'],
  ['ruy-closed', 'Ruy Lopez: Closed Variation', 'official', 'both', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O', 'Rich strategic middlegame with slow maneuvering on both flanks.', 'Prepare d4 for White or counterplay via Na5 and c5 for Black.'],
  ['ruy-exchange', 'Ruy Lopez: Exchange Variation', 'official', 'white', 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O', 'White damages Black queenside structure and aims for a favorable pawn endgame.', 'Use the bishop pair actively and avoid trading queens too cheaply.'],
  ['ruy-marshall', 'Ruy Lopez: Marshall Attack', 'gambit', 'black', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5', 'Dynamic pawn sacrifice giving Black tremendous kingside attacking chances.', 'Stay alert on h2/g2 and trade attackers accurately when defending.'],
  ['ruy-cozio', 'Ruy Lopez: Cozio Defense', 'official', 'black', 'e4 e5 Nf3 Nc6 Bb5 Nge7', 'Flexible old-fashioned setup keeping c6 ready to move.', 'Seize the center with c3 and d4 before Black coordinates.'],
  ['ruy-bird', 'Ruy Lopez: Bird Defense', 'official', 'black', 'e4 e5 Nf3 Nc6 Bb5 Nd4', 'Offbeat defense inviting early trades on d4.', 'Play Nxd4 exd4 and target the exposed d4 pawn.'],
  ['ruy-schliemann', 'Ruy Lopez: Schliemann Gambit', 'gambit', 'black', 'e4 e5 Nf3 Nc6 Bb5 f5', 'Aggressive gambit striking f-file lines immediately.', 'Respond cleanly with Nc3 fxe4 Nxe4 d5 or d3.'],
  ['ruy-steinitz', 'Ruy Lopez: Steinitz Defense', 'official', 'black', 'e4 e5 Nf3 Nc6 Bb5 d6', 'Cramped but sturdy defense anchoring e5.', 'Gain space with d4 and maintain pressure against the pin.'],
  ['ruy-modern-steinitz', 'Ruy Lopez: Modern Steinitz', 'official', 'black', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6', 'Solid defensive choice setting up the Noahs Ark trap idea.', 'Guard the b3/c2 diagonals and avoid dropping the bishop on b3.'],
  ['ruy-arkhangelsk', 'Ruy Lopez: Arkhangelsk', 'official', 'black', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O b5 Bb3 Bb7', 'Lively counterattacking line pressuring e4 with the light-squared bishop.', 'Answer with d3 or c3 keeping e4 overprotected.'],
  ['ruy-chigorin', 'Ruy Lopez: Chigorin Variation', 'official', 'black', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 d4 Qc7', 'Deep positional battle over the center and c-file.', 'Reroute the knight via d2-f1-g3 toward the kingside.'],
  ['ruy-breyer', 'Ruy Lopez: Breyer Variation', 'official', 'black', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Nb8', 'Hyper-flexible regrouping sending the knight to d7.', 'Build central tension with d4 while Black reorganizes.'],
  ['ruy-zaitsev', 'Ruy Lopez: Zaitsev Variation', 'official', 'black', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Bb7 d4 Re8', 'Sharp top-level system piling pressure onto e4.', 'Use Nbd2 and explore Ng5 or a4 counter-tension.'],
  ['ruy-smyslov', 'Ruy Lopez: Smyslov Variation', 'official', 'black', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 h6', 'Classic prophylactic setup stopping Bg5.', 'Continue Nbd2 and Nf1 with standard Spanish maneuvering.'],
  ['ruy-flohr', 'Ruy Lopez: Flohr Variation', 'official', 'black', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Be6', 'Solid development contesting the b3 bishop.', 'Maintain the tension or trade Bxe6 fxe6 followed by d4.'],
  ['ruy-open', 'Ruy Lopez: Open Variation', 'official', 'black', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4', 'Active counterplay seizing the e4 pawn early.', 'Meet with d4 b5 Bb3 d5 dxe5 Be6 and central pressure.'],
  ['ruy-karpov', 'Ruy Lopez: Karpov System', 'official', 'black', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Nd7', 'Maneuvering setup freeing the f-pawn and bishop.', 'Expand with d4 and watch the f7/e6 squares.'],
  ['ruy-dallas', 'Ruy Lopez: Classical Cordel', 'official', 'black', 'e4 e5 Nf3 Nc6 Bb5 Bc5', 'Active bishop placement eyeing f2 early.', 'Answer with c3 and d4 to claim the full center.'],

  // ================= WHITE 1.e4 — ITALIAN GAME =================
  ['italian-giuoco-piano', 'Italian Game: Giuoco Piano', 'official', 'both', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4', 'Classical central clash aiming to open lines against f7 and the center.', 'Take exd4 cxd4 Bb4+ and contest d4 actively.'],
  ['italian-pianissimo', 'Italian Game: Giuoco Pianissimo', 'official', 'both', 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 c3 d6', 'Slow, modern strategic duel focused on subtle piece placement.', 'Avoid premature attacks; improve knights and rook placement.'],
  ['italian-two-knights', 'Italian Game: Two Knights Defense', 'official', 'black', 'e4 e5 Nf3 Nc6 Bc4 Nf6', 'Dynamic counterplay inviting tactical fights around f7.', 'Know Ng5 d5 exd5 Na5 or defend calmly with d3.'],
  ['italian-evans', 'Evans Gambit', 'gambit', 'white', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4', 'Romantic gambit sacrificing the b-pawn for explosive development and c3-d4.', 'Accept carefully and return material early via d6 or Nf6 to catch up.'],
  ['italian-hungarian', 'Italian Game: Hungarian Defense', 'official', 'black', 'e4 e5 Nf3 Nc6 Bc4 Be7', 'Ultra-safe setup avoiding tactical tricks on f7.', 'Take central space with d4 and smooth development.'],
  ['italian-canal', 'Italian Game: Canal Variation', 'official', 'white', 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 Nc3 d6 Bg5', 'Positional pin aiming to pressure d5 and f6.', 'Break the pin comfortably with h6 and Be6/Na5.'],
  ['italian-fried-liver', 'Fried Liver Attack', 'trap', 'white', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+', 'Iconic tactical sacrifice dragging the Black king into the center.', 'Black avoids this via 5...Na5 or 5...b5, never 5...Nxd5??'],
  ['italian-lolli', 'Lolli Attack', 'gambit', 'white', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 d4', 'Sharp alternative to Fried Liver keeping intense central pressure.', 'Carefully calculate ...exd4 and ...Bb4+ checks.'],
  ['italian-max-lange', 'Max Lange Attack', 'gambit', 'white', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5', 'Wild open attacking line with fast castling and central thrust.', 'Reply 6...d5! to counterattack White immediately.'],
  ['italian-jerome', 'Jerome Gambit', 'viral', 'white', 'e4 e5 Nf3 Nc6 Bc4 Bc5 Bxf7+ Kxf7 Nxe5+ Nxe5', 'Wild viral piece sacrifice aiming for disorganization.', 'Accept calmly and tuck the king away to safety; Black is winning.'],
  ['italian-traxler', 'Traxler Counterattack', 'trap', 'black', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 Bc5', 'Explosive gambit ignoring f7 to strike f2 with bishop and queen.', 'Best reply is 5.Bxf7+ Ke7 6.Bb3 or Bd5, avoiding Nxf7??'],
  ['italian-deutz', 'Italian: Deutz Gambit', 'gambit', 'white', 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d4', 'Rapid development gambit targeting an uncastled king.', 'Capture exd4 and strike back with Nxe4 when safe.'],

  // ================= WHITE 1.e4 — SCOTCH, FOUR KNIGHTS, VIENNA, KG =================
  ['scotch-classical', 'Scotch Game: Classical', 'official', 'both', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5', 'Direct central break opening lines for queens and minor pieces.', 'Pressure d4 cleanly with Bc5 and Qf6/Nge7.'],
  ['scotch-schmidt', 'Scotch Game: Schmidt Variation', 'official', 'black', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6', 'Active counter-pressure directly targeting White e4 pawn.', 'Respond with Nxc6 bxc6 e5 Qe7 Qe2 Nd5.'],
  ['scotch-mieses', 'Scotch Game: Mieses Variation', 'official', 'both', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4', 'Complex main line leading to sharp imbalances.', 'Find Ba6 and maneuver carefully against White central pawns.'],
  ['scotch-malaniuk', 'Scotch Game: Malaniuk', 'official', 'black', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bb4+ c3 Bc5', 'Tricky check aiming to misplace White knights.', 'Consolidate with Be3 or Nxc6 bxc6.'],
  ['scotch-gambit', 'Scotch Gambit', 'gambit', 'white', 'e4 e5 Nf3 Nc6 d4 exd4 Bc4', 'Gambit prioritizing rapid piece activity over recapturing on d4.', 'Play Bc5 or Nf6 steering into Two Knights territory.'],
  ['goring-gambit', 'Göring Gambit', 'gambit', 'white', 'e4 e5 Nf3 Nc6 d4 exd4 c3', 'Aggressive pawn sacrifice seeking fast open files.', 'Neutralize with d5! returning the pawn for equality.'],
  ['four-knights-spanish', 'Four Knights: Spanish', 'official', 'both', 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5', 'Harmonious symmetrical development often rich in nuance.', 'Break symmetry actively with Bb4 or Nd4 (Rubinstein).'],
  ['four-knights-scotch', 'Four Knights: Scotch', 'official', 'both', 'e4 e5 Nf3 Nc6 Nc3 Nf6 d4', 'Lively central break avoiding quiet symmetry.', 'Capture exd4 Nxd4 Bb4 Nxc6 bxc6.'],
  ['four-knights-rubinstein', 'Four Knights: Rubinstein', 'official', 'black', 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Nd4', 'Tactical jump challenging the b5 bishop right away.', 'Play Nxd4 exd4 e5 dxc3 exf6.'],
  ['four-knights-halloween', 'Halloween Gambit', 'viral', 'white', 'e4 e5 Nf3 Nc6 Nc3 Nf6 Nxe5', 'Crazy viral knight sacrifice seizing a huge pawn roller.', 'Accept Nxe5 d4 Nc6 d5 Ne5 f4 Ng6 and refute cleanly.'],
  ['four-knights-belgrade', 'Belgrade Gambit', 'gambit', 'white', 'e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 Nd5', 'Sharp gambit aiming to paralyze Black kingside.', 'Answer with Nxe4 or Nb4 keeping cool defense.'],
  ['vienna-gambit', 'Vienna Gambit', 'gambit', 'white', 'e4 e5 Nc3 Nf6 f4', 'Powerful gambit creating strong central dominance.', 'Always answer f4 with 3...d5! Never 3...exf4??'],
  ['vienna-frankenstein', 'Vienna: Frankenstein-Dracula', 'trap', 'both', 'e4 e5 Nc3 Nf6 Bc4 Nxe4 Qh5 Nd6 Bb3 Nc6 Nb5 g6 Qf3 f5 Qd5 Qe7 Nxc7+', 'Chaotic razor-sharp line famed for wild tactics.', 'Study accurately; king safety determines everything.'],
  ['vienna-max-lange', 'Vienna: Max Lange Defense', 'official', 'black', 'e4 e5 Nc3 Nc6', 'Solid reply avoiding early f4 tricks against Nf6.', 'Follow with Bc4 Nf6 d3 or g3/Bg2.'],
  ['vienna-stanley', 'Vienna: Stanley Variation', 'official', 'white', 'e4 e5 Nc3 Nf6 Bc4 Bc5', 'Calm positional Italian-style setup.', 'Continue d3 and watch for Na4/Bg5 ideas.'],
  ['kg-accepted', 'Kings Gambit Accepted', 'gambit', 'white', 'e4 e5 f4 exf4', 'Classic romantic sacrifice blasting open the f-file.', 'Develop swiftly with Nf3 and stop ...Qh4+ checks.'],
  ['kg-declined', 'Kings Gambit Declined', 'official', 'black', 'e4 e5 f4 Bc5', 'Principled refusal keeping White king from castling easily.', 'Contest the center with Nf3 d6 Nc3.'],
  ['kg-falkbeer', 'Falkbeer Countergambit', 'gambit', 'black', 'e4 e5 f4 d5', 'Dynamic counter-strike exploiting White weakened kingside.', 'Answer exd5 e4 d3 Nf6 cleanly.'],
  ['kg-muzio', 'Muzio Gambit', 'viral', 'white', 'e4 e5 f4 exf4 Nf3 g5 Bc4 g4 O-O', 'Legendary piece sacrifice storming f7 with Queen and Rook.', 'Black must defend precisely with ...gxf3 Qxf3 Qf6.'],
  ['kg-kieseritzky', 'Kieseritzky Gambit', 'gambit', 'white', 'e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5', 'Sharpest theoretical branch attacking g4 and f7.', 'Meet with Nf6 or Bg7 to challenge the outpost.'],
  ['kg-allgaier', 'Allgaier Gambit', 'gambit', 'white', 'e4 e5 f4 exf4 Nf3 g5 h4 g4 Ng5', 'Reckless knight sacrifice inviting h6 and Nxf7.', 'After h6 Nxf7 Kxf7 d4 d5 Black holds extra material.'],
  ['kg-cunningham', 'Cunningham Defense', 'gambit', 'black', 'e4 e5 f4 exf4 Nf3 Be7', 'Subtle check threat Bh4+ aiming to dislodge White king.', 'Meet Bh4+ with g3 or play Bc4 calmly.'],
  ['kg-fischer', 'Kings Gambit: Fischer Defense', 'official', 'black', 'e4 e5 f4 exf4 Nf3 d6', 'Bobby Fischers refutation plan stopping Ne5 ideas.', 'Keep position balanced with d4 h6 or Bc4.'],
  ['kg-abbazia', 'Abbazia Defense', 'official', 'black', 'e4 e5 f4 exf4 Nf3 d5', 'Clean central counter striking White center early.', 'Capture exd5 Nf6 Bc4 Nxd5.'],
  ['kg-schallopp', 'Schallopp Defense', 'official', 'black', 'e4 e5 f4 exf4 Nf3 Nf6', 'Energetic counterplay attacking e4 immediately.', 'Push e5 Nh5 d4 d5.'],
  ['kg-hanstein', 'Hanstein Gambit', 'gambit', 'white', 'e4 e5 f4 exf4 Nf3 g5 Bc4 Bg7 O-O', 'Solid positional branch of the romantic gambit.', 'Play d6 d4 h6 and neutralize White bind.'],
  ['kg-philidor', 'KG: Philidor Gambit', 'gambit', 'white', 'e4 e5 f4 exf4 Nf3 g5 Bc4 Bg7 h4 h6 d4 d6', 'Classical kingside assault against g5.', 'Maintain harmony and watch hxg5 hxg5 Rxh8+.'],
  ['kg-macleod', 'MacLeod Defense', 'official', 'black', 'e4 e5 f4 exf4 Nf3 Nc6', 'Direct development inviting d4 d5.', 'Push d4 and gain full central superiority.'],
  ['kg-quaade', 'Quaade Gambit', 'gambit', 'white', 'e4 e5 f4 exf4 Nf3 g5 Nc3', 'Unusual gambit developing Nc3 before Bc4.', 'Reply g4 Ne5 Qh4+ cautiously.'],
  ['bishops-berlin', 'Bishops Opening: Berlin', 'official', 'both', 'e4 e5 Bc4 Nf6', 'Flexible opening avoiding early Petrov symmetry.', 'Continue d3, Nf3, or Nc3 steering into Vienna/Italian.'],
  ['bishops-boi', 'Bishops Opening: Boi', 'official', 'black', 'e4 e5 Bc4 Bc5', 'Classical symmetrical reply keeping options open.', 'Strike with c3 or d3/Nf3.'],
  ['bishops-urusov', 'Urusov Gambit', 'gambit', 'white', 'e4 e5 Bc4 Nf6 d4 exd4 Nf3', 'Dangerous tactical gambit punishing careless pawn grabs.', 'Accept with 4...Nxe4! or defend with 4...d5.'],
  ['bishops-boden-kies', 'Boden-Kieseritzky Gambit', 'trap', 'white', 'e4 e5 Bc4 Nf6 Nf3 Nxe4 Nc3', 'Tricky gambit offering a pawn for blistering attack.', 'Simple defense: Nxc3 dxc3 f6 stops most threats.'],
  ['bishops-lewis', 'Bishops Opening: Lewis', 'gambit', 'white', 'e4 e5 Bc4 Bc5 d4', 'Bold central pawn sacrifice opening lines immediately.', 'Take exd4 and reply d6 or Nf6 smoothly.'],
  ['center-danish', 'Danish Gambit', 'gambit', 'white', 'e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2', 'Two-pawn sacrifice giving White lethal twin bishops aimed at g7/h7.', 'Black returns material cleanly with d5! Bxd5 Nf6!'],
  ['center-halasz', 'Halasz Gambit', 'gambit', 'white', 'e4 e5 d4 exd4 f4', 'Obscure aggressive flank gambit.', 'Counter with d5! or Bb4+ to expose White king.'],
  ['center-game', 'Center Game', 'official', 'white', 'e4 e5 d4 exd4 Qxd4 Nc6 Qe3', 'Early queen activity aiming for fast queenside castling.', 'Attack the queen comfortably with natural piece development.'],
  ['ponziani', 'Ponziani Opening', 'official', 'white', 'e4 e5 Nf3 Nc6 c3', 'Subtle opening preparing d4 with pawn support.', 'Hit back with 3...d5! or 3...Nf6!'],

  // ================= WHITE 1.d4, 1.c4, 1.Nf3, FLANK =================
  ['qgd-orthodox', 'QGD: Orthodox Defense', 'official', 'both', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7', 'Time-tested classical pillar of queen-pawn chess.', 'White prepares Rc1 and Bd3; Black aims for c5 or e5.'],
  ['qgd-lasker', 'QGD: Lasker Defense', 'official', 'black', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 Ne4', 'Simplifying defense trading pieces to ease space cramp.', 'Maintain centralized control and watch d5 pressure.'],
  ['qgd-tartakower', 'QGD: Tartakower Variation', 'official', 'black', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6', 'Rich fianchetto counterplay targeting the long diagonal.', 'Play cxd5 Nxd5 and challenge the hanging pawns.'],
  ['qgd-ragozin', 'QGD: Ragozin Defense', 'official', 'black', 'd4 d5 c4 e6 Nc3 Nf6 Nf3 Bb4', 'Active hybrid between QGD and Nimzo-Indian.', 'Pressure d5 with Bg5 or cxd5 exd5.'],
  ['qgd-vienna', 'QGD: Vienna Variation', 'official', 'black', 'd4 d5 c4 e6 Nc3 Nf6 Nf3 dxc4', 'Sharp dynamic variation seizing the c4 pawn.', 'Respond with e4! launching central tactics.'],
  ['qgd-cambridge', 'QGD: Cambridge Springs', 'trap', 'black', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 e3 c6 Nf3 Qa5', 'Classic trap-laden line pinning Nc3 and targeting c3/e4.', 'Guard carefully with cxd5 or Nd2 to dodge ...Ne4 tricks.'],
  ['qgd-exchange', 'QGD: Exchange Variation', 'official', 'white', 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5', 'Strategic structure favoring minority attack with b4-b5.', 'Fight actively on the kingside with Re8/Nf8/Bg4.'],
  ['qgd-alatortsev', 'QGD: Alatortsev', 'official', 'black', 'd4 d5 c4 e6 Nc3 Be7', 'Flexible move order dodging Bg5 complications.', 'Transition smoothly with Nf3 Nf6 or cxd5.'],
  ['qgd-semi-tarrasch', 'QGD: Semi-Tarrasch', 'official', 'black', 'd4 d5 c4 e6 Nc3 Nf6 Nf3 c5', 'Energetic central contest avoiding isolated queen pawn weaknesses.', 'Capture cxd5 Nxd5 e4 Nxc3 bxc3.'],
  ['qgd-tarrasch', 'QGD: Tarrasch Defense', 'official', 'black', 'd4 d5 c4 e6 Nc3 c5', 'Active piece play at the cost of a possible IQP.', 'Blockade d5 cleanly with g3/Bg2 or Nf3/e3.'],
  ['qgd-harrwitz', 'QGD: Harrwitz Attack', 'official', 'white', 'd4 d5 c4 e6 Nc3 Nf6 Nf3 Be7 Bf4', 'Modern Grandmaster favorite keeping strong f4-e3 control.', 'Counter with c5 or O-O and b6.'],
  ['qgd-manhattan', 'QGD: Manhattan Variation', 'official', 'black', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 e3 Bb4', 'Pinning idea inspired by Westbridge/Manhattan classics.', 'Respond with cxd5 or Bd3 calmly.'],
  ['qgd-janowski', 'QGD: Janowski', 'official', 'black', 'd4 d5 c4 e6 Nc3 a6', 'Offbeat move targeting ...dxc4 and ...b5 expansion.', 'Answer cleanly with cxd5 exd5 Bf4.'],
  ['qga-classical', 'QGA: Classical', 'official', 'both', 'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6', 'Sound open counterplay accepting c4 temporarily.', 'Enjoy free development and counter White center with c5.'],
  ['qga-mannheim', 'QGA: Mannheim', 'official', 'white', 'd4 d5 c4 dxc4 Nf3 Nf6 Qa4+', 'Early queen check aiming to win c4 back swiftly.', 'Answer comfortably with Nc6 or Nbd7.'],
  ['qga-janowski-larsen', 'QGA: Janowski-Larsen', 'official', 'white', 'd4 d5 c4 dxc4 Nf3 Nf6 e3 Bg4', 'Practical system trading the light bishop outside the chain.', 'Press b7/c7 with Bxc4 and Qb3.'],
  ['qga-furman', 'QGA: Furman Variation', 'official', 'white', 'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6 dxc5', 'Quiet positional squeeze aiming for endgame edge.', 'Stay active with Qc7 and b5.'],
  ['qga-central', 'QGA: Central Variation', 'official', 'white', 'd4 d5 c4 dxc4 e4', 'Ambitious central grab offering fast attacking chances.', 'Strike back immediately with e5! or c5!'],
  ['london-classical', 'London System: Classical', 'official', 'white', 'd4 d5 Nf3 Nf6 Bf4', 'Rock-solid universal setup favored from beginners to GMs.', 'Contest actively with c5, Nc6, and Qb6 targeting b2.'],
  ['london-jobava', 'Jobava London', 'official', 'white', 'd4 d5 Nc3 Nf6 Bf4', 'Dynamic aggressive cousin aiming at Nb5 and c7 forks.', 'Neutralize Nb5 with a6, e6, or c5.'],
  ['london-rapport', 'Rapport-Jobava London', 'official', 'white', 'd4 Nf6 Nc3 d5 Bf4 a6', 'Flexible creative battle fighting for dark squares.', 'Continue with e3 or g4/h4 depending on Black setup.'],
  ['london-pereyra', 'London: Pereyra Attack', 'official', 'white', 'd4 d5 Bf4 c5 e3 Nc6 Nf3 Nf6 c3 Qb6', 'Sharp queenside pressure fighting over b2.', 'Stabilize with Qb3 c4 Qc2.'],
  ['london-steinitz', 'London: Early Bf4', 'official', 'white', 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2', 'Classic pyramid pawn shell giving sturdy king safety.', 'Counter with Qb6, cxd4, and Bf5/Bg4.'],
  ['catalan-open', 'Catalan: Open Variation', 'official', 'both', 'd4 Nf6 c4 e6 g3 d5 Bg2 dxc4', 'Elite positional clash combining QGD and a fierce g2 bishop.', 'White sacrifices c4 briefly for huge long-diagonal pressure.'],
  ['catalan-closed', 'Catalan: Closed Variation', 'official', 'both', 'd4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O Nbd7', 'Patient maneuvering battle centered on c4 and e4.', 'Keep the g2 bishop biting through c4/d5 tension.'],
  ['catalan-bogo', 'Catalan: Bogo-Catalan', 'official', 'black', 'd4 Nf6 c4 e6 g3 Bb4+ Bd2 Be7', 'Subtle maneuver misplacing White dark-squared bishop.', 'Answer with Bg2 and solid O-O development.'],
  ['torre-attack', 'Torre Attack', 'official', 'white', 'd4 Nf6 Nf3 e6 Bg5', 'Direct quiet pinning system keeping harmonious development.', 'Counter comfortably with c5 and Qb6 or h6.'],
  ['colle-zucker', 'Colle-Zukertort', 'official', 'white', 'd4 d5 Nf3 Nf6 e3 e6 Bd3 c5 b3', 'Flexible kingside attacking system with Bb2 and Ne5.', 'Meet cleanly with b6, Bb7, and Nbd7.'],
  ['colle-koltanowski', 'Colle-Koltanowski', 'official', 'white', 'd4 d5 Nf3 Nf6 e3 e6 Bd3 c5 c3', 'Classic triangle preparing e4 push after O-O and Nbd2.', 'Fight the e4 break with Bd6 and Qc7.'],
  ['trompowsky-classical', 'Trompowsky Attack', 'official', 'white', 'd4 Nf6 Bg5', 'Aggressive sideline immediately challenging the f6 knight.', 'Answer cleanly with Ne4, d5, or e6.'],
  ['trompowsky-raptor', 'Trompowsky: Raptor', 'official', 'white', 'd4 Nf6 Bg5 Ne4 Bf4 c5 f3 Qa5+ c3 Nf6 d5', 'Energetic modern line seizing central space.', 'Fight back with Qb6 or e6.'],
  ['richter-veresov', 'Richter-Veresov Attack', 'official', 'white', 'd4 d5 Nc3 Nf6 Bg5', 'Energetic piece play steering away from mainstream theory.', 'Challenge directly with Nbd7, c6, or Bf5.'],
  ['stonewall-attack', 'Stonewall Attack', 'official', 'white', 'd4 d5 e3 Nf6 Bd3 c5 c3 Nc6 f4', 'Bulldozer kingside pawn wedge supporting Ne5 attacks.', 'Target the chronically weak e4 outpost with Bg4/Bf5.'],
  ['english-symmetrical', 'English: Symmetrical', 'official', 'both', 'c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7', 'Subtle positional duel over central squares d4 and d5.', 'Look for early breaks via e3/d4 or b4.'],
  ['english-reversed', 'English: Reversed Sicilian', 'official', 'white', 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3', 'Sicilian played by White with an extra tempo.', 'Build tension on d5 and use the extra tempo wisely.'],
  ['english-four-knights', 'English: Four Knights', 'official', 'both', 'c4 e5 Nc3 Nf6 Nf3 Nc6', 'Sound flexible setup delaying pawn commitments.', 'Challenge with d4 or Bb4/g3 lines.'],
  ['english-botvinnik', 'English: Botvinnik System', 'official', 'white', 'c4 e5 Nc3 Nc6 g3 g6 Bg2 Bg7 e4', 'Iron clamp on d5 paired with f4 kingside expansion.', 'Attack White d4 hole or expand on queenside via a6-b5.'],
  ['english-bremen', 'English: Bremen Variation', 'official', 'white', 'c4 e5 Nc3 Nf6 g3 d5 cxd5 Nxd5 Bg2', 'Direct pressure against the d5 knight.', 'Anchor calmly with Nb6 or Be6.'],
  ['english-keres', 'English: Keres', 'official', 'white', 'c4 e5 Nc3 Nc6 g3 f5', 'Ambitious Grand Prix setup reversed.', 'Control the center smoothly with Bg2 and e3/Nge2.'],
  ['english-anglo-indian', 'English: Anglo-Indian', 'official', 'both', 'c4 Nf6 Nc3 e6 e4', 'Sharp Flohr-Mikenas fight invading the center.', 'Answer with d5! or c5!'],
  ['english-anglo-dutch', 'English: Anglo-Dutch', 'official', 'black', 'c4 f5', 'Asymmetrical aggressive struggle aiming for kingside attack.', 'Develop smoothly with g3, Bg2, and d3/Nf3.'],
  ['english-great-snake', 'English: Great Snake', 'official', 'black', 'c4 g6 Nc3 Bg7 g3 c5 Bg2 Nc6', 'Flexible Dragon-style maneuvering.', 'Prepare Rb1-b4 or e3-d4 central expansion.'],
  ['english-mikenas', 'English: Mikenas-Carls', 'official', 'white', 'c4 Nf6 Nc3 e6 e4 d5', 'Explosive tactical fight over e5 and d5.', 'Push e5 d4 exf6 dxc3 bxc3.'],
  ['reti-opening', 'Réti Opening', 'official', 'white', 'Nf3 d5 c4', 'Hypermodern flank opening tempting Black into overextending.', 'Respond with dxc4, d4, or c6 cleanly.'],
  ['kia-setup', 'Kings Indian Attack', 'official', 'white', 'Nf3 d5 g3 Nf6 Bg2 c6 O-O', 'Universal fianchetto setup launching slow kingside e4-e5 attacks.', 'Seize central space and counter on the queenside.'],
  ['nimzo-larsen', 'Nimzo-Larsen Attack', 'official', 'white', 'b3 e5 Bb2', 'Creative flank pressure targeting e5 and the kingside diagonal.', 'Protect e5 solidly with Nc6 and claim central space.'],
  ['bird-opening', 'Bird Opening', 'official', 'white', 'f4 d5 Nf3 Nf6 e3', 'Offbeat Dutch in reverse fighting for e5.', 'Answer aggressively with 1...e5! (Froms) or solid d5/g6.'],
  ['polish-orangutan', 'Polish (Orangutan) Opening', 'viral', 'white', 'b4', 'Playful b-pawn thrust expanding on the queenside early.', 'Claim the center immediately with e5 or d5.'],
  ['grob-attack', 'Grob Attack', 'viral', 'white', 'g4', 'Wild meme-famous flank push wrecking White own kingside.', 'Grab the center with 1...d5! attacking g4 directly.'],
  ['clemenz-opening', 'Clemenz Opening', 'viral', 'white', 'h3', 'Slow passive waiting move conceding the initiative.', 'Seize the center with d5 or e5 right away.'],
  ['amar-opening', 'Amar (Paris) Opening', 'viral', 'white', 'Nh3', 'Awkward knight placement leaving the center vacant.', 'Punish directly with 1...d5 threatening Bxh3.'],
  ['anderssen-opening', 'Anderssen Opening', 'official', 'white', 'a3', 'Quiet prophylactic pawn move keeping options flexible.', 'Develop normally with d5 or e5.'],
  ['mieses-opening', 'Mieses Opening', 'official', 'white', 'd3', 'Modest pawn move preparing slow setups.', 'Occupy center cleanly with d5 and e5.'],
  ['ware-opening', 'Ware Opening', 'viral', 'white', 'a4', 'Quirky rook-pawn lunge offering no central control.', 'Take center immediately with e5 or d5.'],
  ['sodium-durkin', 'Sodium (Durkin) Attack', 'viral', 'white', 'Na3', 'Eccentric flank knight jump neglecting the center.', 'Expand comfortably with d5 and e5.'],
  ['saragossa-opening', 'Saragossa Opening', 'official', 'white', 'c3', 'Cautious pawn move transposing to Caro-Kann reversed.', 'Respond cleanly with d5 or e5.'],
  ['vant-kruijs', 'Van t Kruijs Opening', 'official', 'white', 'e3', 'Passive flexible start opening the light bishop.', 'Occupy the center with d5 or e5.'],

  // ================= BLACK vs 1.e4 — SICILIAN =================
  ['sicilian-najdorf', 'Sicilian: Najdorf', 'official', 'black', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', 'Apex fighting Sicilian preventing Bb5/Nb5 and launching ...e5 or ...b5.', 'White fights sharply with Be3, Bg5, Be2, or Bc4.'],
  ['sicilian-dragon', 'Sicilian: Dragon', 'official', 'black', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6', 'Explosive opposite-side castling battle featuring the g7 Dragon bishop.', 'Yugoslav Attack (Be3, f3, Qd2, O-O-O) is the sharpest test.'],
  ['sicilian-accel-dragon', 'Sicilian: Accelerated Dragon', 'official', 'black', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6', 'Saves the d6 tempo hoping to strike ...d5 in one move.', 'Test with the Maroczy Bind (c4).'],
  ['sicilian-hyper-dragon', 'Sicilian: Hyper-Accelerated Dragon', 'official', 'black', 'e4 c5 Nf3 g6 d4 cxd4 Nxd4 Bg7', 'Ultra-fast fianchetto dodging Rossolimo lines.', 'Contest with c4 (Maroczy) or Nc3.'],
  ['sicilian-sveshnikov', 'Sicilian: Sveshnikov', 'official', 'black', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5', 'Dynamic modern monster accepting a weak d5 square for fierce activity.', 'Answer with Ndb5 d6 Bg5 a6 Na3 b5.'],
  ['sicilian-kalashnikov', 'Sicilian: Kalashnikov', 'official', 'black', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 e5', 'Sharp cousin of Sveshnikov skipping Nf6 to speed ...f5.', 'Answer Ndb5 d6 c4 or Nd5.'],
  ['sicilian-classical', 'Sicilian: Classical', 'official', 'black', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6', 'Classical balanced development leading to Richter-Rauzer or Sozin.', 'Choose Bg5, Bc4, or Be2 with lively play.'],
  ['sicilian-scheveningen', 'Sicilian: Scheveningen', 'official', 'black', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6', 'Flexible small center preparing ...Be7, ...O-O, and ...a6-...b5.', 'Watch the fiery Keres Attack (g4!).'],
  ['sicilian-taimanov', 'Sicilian: Taimanov', 'official', 'black', 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6', 'Versatile setup aiming for ...Qc7 and ...a6 without early d6.', 'Test with Nxc6, Nc3 Qc7 Be3.'],
  ['sicilian-kan', 'Sicilian: Kan (Paulsen)', 'official', 'black', 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6', 'Ultra-elastic hedgehog style ready to adapt against anything.', 'Clamp space cleanly with Bd3 or c4.'],
  ['sicilian-richter-rauzer', 'Sicilian: Richter-Rauzer', 'official', 'white', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Bg5', 'Aggressive setup racing toward opposite castling.', 'Counter with e6, Bd7, and Qb6/a6.'],
  ['sicilian-sozin', 'Sicilian: Sozin Attack', 'official', 'white', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Bc4', 'Pressuring f7 and e6 immediately along the a2-g8 diagonal.', 'Answer smoothly with e6 and a6/Be7.'],
  ['sicilian-boleslavsky', 'Sicilian: Boleslavsky', 'official', 'black', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Be2 e5', 'Classical precursor to the Sveshnikov embracing d5 hole.', 'Use Nb3 and Be3/Bg5 eyeing d5.'],
  ['sicilian-alapin', 'Sicilian: Alapin (c3)', 'official', 'white', 'e4 c5 c3', 'Solid anti-Sicilian building a classic e4-d4 pawn center.', 'Strike back immediately with d5! or Nf6!'],
  ['sicilian-closed', 'Sicilian: Closed', 'official', 'white', 'e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6', 'Slow positional buildup targeting kingside f4-f5 attack.', 'Expand fast on the queenside with Rb8 and b5.'],
  ['sicilian-grand-prix', 'Sicilian: Grand Prix Attack', 'official', 'white', 'e4 c5 Nc3 Nc6 f4', 'Direct romantic attack against the Black kingside.', 'Meet cleanly with g6, Bg7, d6, and e6-Nge7.'],
  ['sicilian-rossolimo', 'Sicilian: Rossolimo', 'official', 'white', 'e4 c5 Nf3 Nc6 Bb5', 'Top-level anti-Sicilian aiming to double c-pawns.', 'Respond reliably with g6, e6, or d6.'],
  ['sicilian-moscow', 'Sicilian: Moscow Variation', 'official', 'white', 'e4 c5 Nf3 d6 Bb5+', 'Practical sideline simplifying out of heavy Najdorf theory.', 'Answer Bd7, Nd7, or Nc6 cleanly.'],
  ['sicilian-smith-morra', 'Smith-Morra Gambit', 'gambit', 'white', 'e4 c5 d4 cxd4 c3', 'Dangerous tactical gambit trading a pawn for open c/d files.', 'Decline safely with Nf6! or defend precisely if accepted.'],
  ['sicilian-wing', 'Sicilian: Wing Gambit', 'gambit', 'white', 'e4 c5 b4', 'Aggressive distraction gambit pulling the c-pawn off d4.', 'Take cxb4 and strike the center with d5!'],
  ['sicilian-okelly', 'Sicilian: O Kelly', 'official', 'black', 'e4 c5 Nf3 a6', 'Sneaky move-order trick hoping for 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 e5!', 'Play 3.c3! or 3.c4! to avoid letting Black equalize easily.'],
  ['sicilian-nimzowitsch', 'Sicilian: Nimzowitsch', 'official', 'black', 'e4 c5 Nf3 Nf6', 'Provoking e5 to fight Alekhine-style with a c5 pawn.', 'Push 3.e5 Nd5 4.Nc3 e6 5.Nxd5 exd5 6.d4.'],
  ['sicilian-lowenthal', 'Sicilian: Löwenthal', 'official', 'black', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 e5 Nb5 a6 Nd6+', 'Wild early variation giving up the dark bishop.', 'Black keeps compensation only if coordinated carefully.'],
  ['sicilian-chekhover', 'Sicilian: Chekhover', 'official', 'white', 'e4 c5 Nf3 d6 d4 cxd4 Qxd4', 'Tricky queen recapture challenging Nc6.', 'Answer Nc6 Bb5 Bd7 Bxc6 Bxc6.'],

  // ================= BLACK vs 1.e4 — FRENCH, CARO-KANN, SCANDI, PIRC, ETC. =================
  ['french-winawer', 'French: Winawer', 'official', 'both', 'e4 e6 d4 d5 Nc3 Bb4', 'Tensely imbalanced classic fighting over e4 and c3.', 'Push e5 c5 a3 Bxc3+ bxc3 Ne7 for dynamic warfare.'],
  ['french-classical', 'French: Classical', 'official', 'both', 'e4 e6 d4 d5 Nc3 Nf6', 'Principled central tension keeping all pieces active.', 'Meet with e5 Nfd7 f4 or Bg5.'],
  ['french-advance', 'French: Advance', 'official', 'white', 'e4 e6 d4 d5 e5', 'Gains kingside space while locking the center.', 'Black attacks the d4 base relentlessly via c5, Nc6, Qb6.'],
  ['french-tarrasch', 'French: Tarrasch', 'official', 'white', 'e4 e6 d4 d5 Nd2', 'Flexible setup avoiding the Winawer pin.', 'Counter with c5, Nf6, or dxe4.'],
  ['french-exchange', 'French: Exchange', 'official', 'both', 'e4 e6 d4 d5 exd5 exd5', 'Symmetrical structure freeing both light bishops.', 'Stay active with Bd3/Nf3 or c4 to avoid lifeless symmetry.'],
  ['french-burn', 'French: Burn Variation', 'official', 'black', 'e4 e6 d4 d5 Nc3 Nf6 Bg5 dxe4', 'Simplifying approach relieving central tension early.', 'Keep light bishop safe and prepare Be7/Nbd7.'],
  ['french-maccutcheon', 'French: MacCutcheon', 'official', 'black', 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Bb4', 'Razor-sharp counter-pin fighting straight back.', 'White responds with e5 h6 Bd2 Bxc3 bxc3 Ne4.'],
  ['french-steinitz', 'French: Steinitz', 'official', 'white', 'e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7 f4 c5 Nf3 Nc6 Be3', 'Massive central chain battle.', 'Race toward queenside play with Qb6 and cxd4.'],
  ['french-rubinstein', 'French: Rubinstein', 'official', 'black', 'e4 e6 d4 d5 Nc3 dxe4 Nxe4', 'Solid classical reply seeking calm positional equality.', 'Watch White space edge and counter via Nbd7/Ngf6.'],
  ['french-milner-barry', 'French: Milner-Barry Gambit', 'gambit', 'white', 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Bd3 cxd4 cxd4 Bd7 O-O Nxd4', 'Classic pawn sacrifice unleashing fast development against the Black king.', 'Defend precisely before grabbing the second d4 pawn.'],
  ['french-alekhine-chatard', 'French: Alekhine-Chatard Attack', 'gambit', 'white', 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 h4', 'Fierce kingside h-pawn sacrifice.', 'Do not blindly grab Bxg5; consider c5 or a6.'],
  ['french-two-knights', 'French: Two Knights', 'official', 'white', 'e4 e6 d4 d5 Nc3 Nf6 Bg5 dxe4 Nxe4', 'Practical development keeping strong knights.', 'Solid defense with Be7 and O-O.'],
  ['caro-classical', 'Caro-Kann: Classical', 'official', 'black', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5', 'Trademark rock-solid defense activating the light bishop cleanly.', 'Challenge Bf5 with Ng3 Bg6 h4 h6 Nf3.'],
  ['caro-advance', 'Caro-Kann: Advance', 'official', 'white', 'e4 c6 d4 d5 e5 Bf5', 'Space-grabbing battle around the c5/e6 breaks.', 'White can press with Nf3/Be2 (Short) or h4-g4 (Tal).'],
  ['caro-exchange', 'Caro-Kann: Exchange', 'official', 'both', 'e4 c6 d4 d5 exd5 cxd5 Bd3', 'Healthy Carlsbad pawn structure with clear minority attack plans.', 'Meet Bd3 Nc6 c3 Nf6 Bf4 Bg4.'],
  ['caro-panov', 'Caro-Kann: Panov-Botvinnik', 'official', 'white', 'e4 c6 d4 d5 exd5 cxd5 c4', 'Dynamic IQP battle opening lines early.', 'Meet with Nf6, Nc6, and g6/e6 pressure on d4.'],
  ['caro-fantasy', 'Caro-Kann: Fantasy Variation', 'gambit', 'white', 'e4 c6 d4 d5 f3', 'Sharp aggressive attempt establishing a broad center.', 'Reply cleanly with dxe4 or e6.'],
  ['caro-two-knights', 'Caro-Kann: Two Knights', 'official', 'white', 'e4 c6 d4 d5 Nc3 Nf6', 'Flexible knight-first setup delaying d4 commits.', 'Develop smoothly with e5 or exd5.'],
  ['caro-tartakower', 'Caro-Kann: Tartakower', 'official', 'black', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Nxf6+ exf6', 'Unbalanced solid setup keeping open lines and healthy king safety.', 'White plays c3 and Bd3 targeting queenside endgame.'],
  ['caro-gurgenidze', 'Caro-Kann: Gurgenidze', 'official', 'black', 'e4 c6 d4 g6', 'Modern hybrid combining Caro-Kann with g7 fianchetto.', 'Take central space with Nc3 Bg7 Nf3 d5.'],
  ['caro-bronstein', 'Caro-Kann: Bronstein-Larsen', 'official', 'black', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Nxf6+ gxf6', 'Doubled f-pawns traded for open g-file counterplay.', 'Castle carefully and target Black ragged kingside.'],
  ['caro-alien', 'Alien Gambit (Viral Caro-Kann)', 'viral', 'white', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 h6 Nxf7', 'Viral shock sacrifice tearing open Black king position on move 6.', 'Defend calmly with Kxf7 Nf3 Bf5 or e6; avoid blundering the queen.'],
  ['scandi-mises', 'Scandinavian: Mieses-Kotrč', 'official', 'black', 'e4 d5 exd5 Qxd5 Nc3 Qa5', 'Direct classic Scandinavian keeping the queen active along a5-e1.', 'Develop swiftly with d4, Nf3, Bd2.'],
  ['scandi-qd6', 'Scandinavian: Qd6 Variation', 'official', 'black', 'e4 d5 exd5 Qxd5 Nc3 Qd6', 'Modern safe queen retreat avoiding Bd2 tempo tricks.', 'Gain space smoothly with d4, Nf3, g3/Bc4.'],
  ['scandi-qd8', 'Scandinavian: Classical Qd8', 'official', 'black', 'e4 d5 exd5 Qxd5 Nc3 Qd8', 'Ultra-solid retreat accepting tempo loss for zero weaknesses.', 'Build a huge lead in development cleanly.'],
  ['scandi-modern', 'Scandinavian: Modern Nf6', 'official', 'black', 'e4 d5 exd5 Nf6', 'Avoids early queen moves aiming to recapture smoothly.', 'Test with d4 Nxd5 Nf3 or c4.'],
  ['scandi-portuguese', 'Scandinavian: Portuguese Gambit', 'gambit', 'black', 'e4 d5 exd5 Nf6 d4 Bg4', 'Tricky active gambit seeking rapid development.', 'Answer cleanly with f3 Bf5 c4 or Bb5+.'],
  ['scandi-icelandic', 'Scandinavian: Icelandic Gambit', 'gambit', 'black', 'e4 d5 exd5 Nf6 c4 e6', 'Aggressive gambit opening the e-file fast.', 'Reply dxe6 Bxe6 d4 Bb4+ cleanly.'],
  ['scandi-gubinsky', 'Scandinavian: Gubinsky-Melts', 'official', 'black', 'e4 d5 exd5 Qxd5 Nc3 Qd6 d4 Nf6 Nf3 a6', 'Flexible prophylaxis preventing Nb5 harassment.', 'Expand centrally and develop harmoniously.'],
  ['pirc-austrian', 'Pirc: Austrian Attack', 'official', 'white', 'e4 d6 d4 Nf6 Nc3 g6 f4', 'Fiery three-pawn center charging forward early.', 'Counter quickly with c5! or O-O and c6/e5.'],
  ['pirc-classical', 'Pirc: Classical', 'official', 'both', 'e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O', 'Solid positional clash over the center.', 'Fight with e5 or c5 breaks once castled.'],
  ['pirc-150', 'Pirc: 150 Attack', 'official', 'white', 'e4 d6 d4 Nf6 Nc3 g6 Be3 Bg7 Qd2', 'Sharp English-style setup aiming for Bh6 and kingside storm.', 'Counter fast with c6, b5, and Qa5.'],
  ['modern-standard', 'Modern Defense', 'official', 'black', 'e4 g6 d4 Bg7 Nc3 d6', 'Ultra-flexible hypermodern counterattacking setup.', 'Strike the center using c5, e5, or c6-b5.'],
  ['modern-hippo', 'Modern: Hippopotamus Defense', 'official', 'black', 'e4 g6 d4 Bg7 Nc3 d6 Nf3 a6 Be2 b6 O-O Bb7 Re1 e6', 'Coiled sixth-rank fortress waiting for White to overextend.', 'Keep pawn breaks patient; punish premature launches.'],
  ['alekhine-four-pawns', 'Alekhine: Four Pawns Attack', 'official', 'white', 'e4 Nf6 e5 Nd5 d4 d6 c4 Nb6 f4', 'Maximum space grab challenging Black to topple the giant center.', 'Strike relentlessly with dxe5 fxe5 Nc6 and Bf5.'],
  ['alekhine-modern', 'Alekhine: Modern Variation', 'official', 'both', 'e4 Nf6 e5 Nd5 d4 d6 Nf3', 'Sensible main line avoiding overextension.', 'Respond with Bg4, g6, or dxe5.'],
  ['alekhine-exchange', 'Alekhine: Exchange Variation', 'official', 'white', 'e4 Nf6 e5 Nd5 d4 d6 c4 Nb6 exd6', 'Solid positional edge clamping down on central squares.', 'Recapture exd6 or cxd6 cleanly.'],
  ['alekhine-chase', 'Alekhine: Chase Variation', 'official', 'white', 'e4 Nf6 e5 Nd5 c4 Nb6 c5 Nd5', 'Aggressive space gain chasing the knight around the board.', 'Counter White overstretched pawns with d6 and e6.'],
  ['petroff-classical', 'Petroff Defense: Classical', 'official', 'black', 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5', 'Symmetrical fortress famed for its drawing toughness.', 'Play accurately with Bd3 Bd6 O-O and c4 tension.'],
  ['petroff-stafford', 'Stafford Gambit', 'viral', 'black', 'e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6', 'Viral internet trap machine aiming at f2/g4 mate motifs.', 'White stays rock solid with 5.d3! or 5.Nc3! never greedy grabs.'],
  ['petroff-cochrane', 'Cochrane Gambit', 'gambit', 'white', 'e4 e5 Nf3 Nf6 Nxe5 d6 Nxf7 Kxf7', 'Romantic knight sacrifice dragging the Black king forward.', 'Black holds extra piece if careful with d5 and Re8.'],
  ['petroff-three-knights', 'Petroff: Three Knights', 'official', 'white', 'e4 e5 Nf3 Nf6 Nc3', 'Calm solid choice sidestepping main Petroff lines.', 'Reply Bb4 or Nc6 for comfortable equality.'],
  ['philidor-hanham', 'Philidor: Hanham', 'official', 'black', 'e4 e5 Nf3 d6 d4 Nd7', 'Solid closed system avoiding premature exchanges.', 'Gain space smoothly with Bc4 Ngf6 O-O.'],
  ['philidor-exchange', 'Philidor: Exchange', 'official', 'both', 'e4 e5 Nf3 d6 d4 exd4 Nxd4', 'Open central structure giving White a mild lead in space.', 'Keep pieces active via Nf6 and Be7.'],
  ['philidor-lion', 'Philidor: Black Lion', 'official', 'black', 'e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7', 'Compact ferocious setup aiming for ...c6, ...Qc7, and ...h6-...g5.', 'Meet cleanly with Bc4 and a4 stopping queenside expansion.'],
  ['owen-defense', 'Owen Defense', 'official', 'black', 'e4 b6 d4 Bb7', 'Hypermodern flank idea pressuring e4 right away.', 'Guard e4 simply with Bd3 and Nf3.'],
  ['st-george', 'St. George Defense', 'viral', 'black', 'e4 a6 d4 b5', 'Offbeat surprise opening aiming to annoy 1.e4 players.', 'Claim full center and swift development.'],
  ['nimzowitsch-kennedy', 'Nimzowitsch Defense: Kennedy', 'official', 'black', 'e4 Nc6 d4 e5', 'Dynamic tricky strike contesting the center quickly.', 'Push d5! chasing the knight or dxe5.'],
  ['nimzowitsch-colorado', 'Colorado Gambit', 'gambit', 'black', 'e4 Nc6 Nf3 f5', 'Obscure fiery countergambit aiming at f-file activity.', 'Respond cleanly with exf5 d5 d4.'],
  ['borg-basman', 'Borg (Basman) Defense', 'viral', 'black', 'e4 g5', 'Reckless viral flank push weakening f7/h5 disastrously.', 'Seize full center with 2.d4! hitting g5 cleanly.'],

  // ================= BLACK vs 1.d4 — INDIAN, SLAV, DUTCH, BENONI, ETC. =================
  ['kid-classical', 'Kings Indian: Classical', 'official', 'both', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5', 'Monumental fighting classic with opposing flank storms.', 'White attacks queenside (c5); Black storms kingside (f5-f4).'],
  ['kid-samisch', 'Kings Indian: Sämisch', 'official', 'white', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3', 'Ironclad center preparing Be3, Qd2, and g4.', 'Counter sharply with c5, e5, or b5.'],
  ['kid-four-pawns', 'Kings Indian: Four Pawns', 'official', 'white', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4', 'Ultra-ambitious pawn roller staking the entire center.', 'Strike fast with c5! and e6! to collapse it.'],
  ['kid-fianchetto', 'Kings Indian: Fianchetto', 'official', 'both', 'd4 Nf6 c4 g6 Nc3 Bg7 Nf3 d6 g3 O-O Bg2', 'Calm positional fight avoiding wild king hunts.', 'Play c6/Nbd7/e5 or c5 for counterplay.'],
  ['kid-averbakh', 'Kings Indian: Averbakh', 'official', 'white', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Be2 O-O Bg5', 'Clamping down on e7/e5 and slowing ...f5.', 'Answer aggressively with c5, Na6, or h6.'],
  ['kid-petrosian', 'Kings Indian: Petrosian', 'official', 'white', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 d5', 'Locking the center early before maneuvering queenside.', 'Prepare ...f5 and dark-square kingside pressure.'],
  ['kid-gligoric', 'Kings Indian: Gligoric', 'official', 'white', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 Be3', 'Flexible modern setup delaying d5 commits.', 'Stay sharp with Ng4 or exd4 Nxd4 Re8.'],
  ['kid-bayonet', 'Kings Indian: Bayonet Attack', 'official', 'white', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7 b4', 'Fastest queenside battering ram against Black KID.', 'Counter immediately with Nh5 and f5.'],
  ['kid-makogonov', 'Kings Indian: Makogonov', 'official', 'white', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 h3', 'Restricts ...Bg4/...Ng4 while preparing g4.', 'Strike the center cleanly with c5 or e5.'],
  ['grunfeld-exchange', 'Grünfeld: Exchange', 'official', 'both', 'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7', 'Titanic struggle: huge White center vs sniper g7 bishop.', 'Attack d4 relentlessly with c5, Nc6, and Bg4.'],
  ['grunfeld-russian', 'Grünfeld: Russian System', 'official', 'white', 'd4 Nf6 c4 g6 Nc3 d5 Nf3 Bg7 Qb3', 'Early queen pressure aimed straight at d5.', 'Defend cleanly with dxc4 Qxc4 O-O e4.'],
  ['grunfeld-fianchetto', 'Grünfeld: Fianchetto', 'official', 'both', 'd4 Nf6 c4 g6 Nf3 Bg7 g3 d5', 'Solid positional branch neutralizing sharp tactics.', 'Challenge c5/dxc4 and coordinate smoothly.'],
  ['grunfeld-brinckmann', 'Grünfeld: Brinckmann', 'official', 'white', 'd4 Nf6 c4 g6 Nc3 d5 Bf4 Bg7 e3 O-O', 'Solid pressure keeping e3 and c4 sturdy.', 'Hit back with c5 right away.'],
  ['grunfeld-three-knights', 'Grünfeld: Three Knights', 'official', 'white', 'd4 Nf6 c4 g6 Nc3 d5 Nf3 Bg7 e3', 'Quiet developing branch.', 'Seize activity with c5 and O-O.'],
  ['grunfeld-stockholm', 'Grünfeld: Stockholm', 'official', 'white', 'd4 Nf6 c4 g6 Nc3 d5 Bg5 Ne4', 'Direct tactical clash over c3 and d5.', 'Handle with cxd5 or Nxe4 dxe4.'],
  ['nimzo-rubinstein', 'Nimzo-Indian: Rubinstein', 'official', 'both', 'd4 Nf6 c4 e6 Nc3 Bb4 e3', 'Classical mainstay fighting cleanly for central harmony.', 'Black responds with O-O, d5, c5, or b6.'],
  ['nimzo-classical', 'Nimzo-Indian: Classical', 'official', 'white', 'd4 Nf6 c4 e6 Nc3 Bb4 Qc2', 'Refuses doubled pawns while eyeing e4.', 'Contest strongly with O-O, d5, or c5.'],
  ['nimzo-samisch', 'Nimzo-Indian: Sämisch', 'official', 'white', 'd4 Nf6 c4 e6 Nc3 Bb4 a3 Bxc3+ bxc3', 'Bold bishop-pair vs shattered c-pawns fight.', 'Blockade c4 with ...c5, ...Nc6, ...b6, and ...Na5.'],
  ['nimzo-hubner', 'Nimzo-Indian: Hübner', 'official', 'black', 'd4 Nf6 c4 e6 Nc3 Bb4 e3 c5 Bd3 Nc6 Nf3 Bxc3+ bxc3 d6', 'Rigid fortress fixing White doubled c-pawns.', 'Prepare e5 and keep c4 immobilized.'],
  ['nimzo-kasparov', 'Nimzo-Indian: Kasparov', 'official', 'white', 'd4 Nf6 c4 e6 Nc3 Bb4 Nf3', 'Dynamic development avoiding early structural commits.', 'Meet with c5, b6, or d5.'],
  ['nimzo-leningrad', 'Nimzo-Indian: Leningrad', 'official', 'white', 'd4 Nf6 c4 e6 Nc3 Bb4 Bg5', 'Active pin challenging Black dark-square control.', 'Reply h6 Bh4 c5 d5 d6 or Bxc3+.'],
  ['nimzo-spielmann', 'Nimzo-Indian: Spielmann', 'official', 'white', 'd4 Nf6 c4 e6 Nc3 Bb4 Qb3', 'Early attack pressing the pinned bishop.', 'Answer simply with c5! dxc5 Nc6.'],
  ['nimzo-zurich', 'Nimzo-Indian: Zürich', 'official', 'black', 'd4 Nf6 c4 e6 Nc3 Bb4 Qc2 Nc6', 'Energetic counterpressure eyeing d4.', 'Play Nf3 d6 Bd2 or e3.'],
  ['qid-petrosian', 'Queens Indian: Petrosian', 'official', 'white', 'd4 Nf6 c4 e6 Nf3 b6 a3', 'Prevents ...Bb4+ while contesting central control.', 'Answer with Bb7 and d5 or c5.'],
  ['qid-classical', 'Queens Indian: Classical', 'official', 'both', 'd4 Nf6 c4 e6 Nf3 b6 g3 Bb7 Bg2', 'Rich maneuvering contest over the e4 square.', 'Keep dark squares solid with Be7 and O-O.'],
  ['qid-fianchetto', 'Queens Indian: Fianchetto', 'official', 'both', 'd4 Nf6 c4 e6 Nf3 b6 g3 Ba6', 'Modern sharp jump directly poking the c4 pawn.', 'Defend smoothly with b3 or Nbd2.'],
  ['slav-mainline', 'Slav Defense: Main Line', 'official', 'both', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5', 'Rock-solid barrier preserving the light-squared bishop.', 'White plays e3 or Ne5 seeking central edge.'],
  ['slav-czech', 'Slav: Czech Variation', 'official', 'black', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4', 'Solid classical layout clamping down on e4.', 'Keep king safe and aim for ...c5 break.'],
  ['slav-exchange', 'Slav: Exchange Variation', 'official', 'both', 'd4 d5 c4 c6 cxd5 cxd5', 'Quiet symmetrical setup demanding careful piece activity.', 'Fight symmetry with Bf5/Nc6 and smooth development.'],
  ['slav-schlechter', 'Slav: Schlechter', 'official', 'black', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 g6', 'Flexible Grunfeld-Slav blend keeping solid center.', 'Test with cxd5 cxd5 Bf4.'],
  ['slav-geller', 'Slav: Geller Gambit', 'gambit', 'white', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 e4 b5', 'Wild aggressive gambit exploding the center immediately.', 'Push e5 Nd5 a4 and strike b5.'],
  ['slav-alapin', 'Slav: Alapin', 'official', 'black', 'd4 d5 c4 c6 Nf3 Nf6 e3', 'Low-theory solid fight avoiding heavy mainline traps.', 'Activate Bf5/Bg4 comfortably.'],
  ['semislav-meran', 'Semi-Slav: Meran', 'official', 'both', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6 e3 Nbd7 Bd3 dxc4 Bxc4 b5', 'Dynamic counterattack exploding on the queenside.', 'Prepare ...a6, ...Bb7, and ...c5.'],
  ['semislav-botvinnik', 'Semi-Slav: Botvinnik', 'gambit', 'both', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6 Bg5 dxc4 e4 b5 e5 h6 Bh4 g5', 'One of the deepest, sharpest tactical wars in all of chess.', 'Precision memorization and fearless calculation required.'],
  ['semislav-moscow', 'Semi-Slav: Moscow', 'official', 'black', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6 Bg5 h6 Bh4 dxc4', 'Sharp exchange keeping extra pawn with tense kingside.', 'White compensates via rapid central play e4.'],
  ['semislav-anti-moscow', 'Semi-Slav: Anti-Moscow', 'gambit', 'black', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6 Bg5 h6 Bh4 g5', 'Ultra-aggressive gambit line seizing kingside space.', 'Stay composed against White central attack.'],
  ['semislav-noteboom', 'Semi-Slav: Noteboom', 'gambit', 'black', 'd4 d5 c4 c6 Nc3 e6 Nf3 dxc4 a4 Bb4', 'Two connected passed queenside pawns vs White center.', 'Trade carefully and push the b/c pawns.'],
  ['dutch-leningrad', 'Dutch: Leningrad', 'official', 'black', 'd4 f5 g3 Nf6 Bg2 g6 Nf3 Bg7 O-O O-O', 'Fierce fianchetto battle fighting for ...e5.', 'White counters along the b-file and center.'],
  ['dutch-stonewall', 'Dutch: Stonewall', 'official', 'black', 'd4 f5 c4 Nf6 g3 e6 Bg2 d5', 'Bulldozer clamp eyeing e4 while conceding e5 hole.', 'Target e5 outpost with Nf3-e5 or Nh3-f4.'],
  ['dutch-classical', 'Dutch: Classical', 'official', 'black', 'd4 f5 g3 Nf6 Bg2 e6 Nf3 Be7', 'Harmonious flexible setup aiming for ...e5 or ...d6.', 'Pressure kingside gently and maintain central tension.'],
  ['dutch-staunton', 'Dutch: Staunton Gambit', 'gambit', 'white', 'd4 f5 e4', 'Direct romantic strike ripping open the weakened e8-h5 diagonal.', 'Accept carefully and guard e6/h5 squares.'],
  ['benoni-modern', 'Modern Benoni', 'official', 'black', 'd4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6', 'Asymmetrical dynamite with queenside pawns vs central attack.', 'Race ...a6/...b5 before White breaks e4-e5.'],
  ['benoni-classical', 'Benoni: Classical', 'official', 'both', 'd4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 e4 g6 Nf3 Bg7 Be2 O-O O-O', 'Textbook Benoni main line.', 'Target d5 and stop e4-e5 thrust.'],
  ['benoni-taimanov', 'Benoni: Taimanov Attack', 'official', 'white', 'd4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 e4 g6 f4', 'Explosive direct central push aiming at e5.', 'Counter sharply with Bg7, O-O, and Re8.'],
  ['benoni-czech', 'Czech Benoni', 'official', 'black', 'd4 Nf6 c4 c5 d5 e5', 'Solid closed wedge steering away from open Benoni tactics.', 'Prepare ...f5 after developing neatly.'],
  ['benko-gambit', 'Benko Gambit', 'gambit', 'black', 'd4 Nf6 c4 c5 d5 b5', 'Long-term positional pawn sacrifice for lasting a/b-file pressure.', 'Accept cxb5 a6 and stay cool defending queenside.'],
  ['bogo-indian', 'Bogo-Indian Defense', 'official', 'black', 'd4 Nf6 c4 e6 Nf3 Bb4+', 'Smooth solid alternative to Nimzo-Indian.', 'Block cleanly with Bd2 or Nbd2.'],
  ['old-indian', 'Old Indian Defense', 'official', 'black', 'd4 Nf6 c4 d6 Nc3 e5', 'Solid classical cousin of King s Indian.', 'Control d5 and develop smoothly.'],
  ['chigorin-defense', 'Chigorin Defense', 'official', 'black', 'd4 d5 c4 Nc6', 'Hyper-active offbeat challenge directly targeting d4.', 'Play Nf3 Bg4 or cxd5 Qxd5 Nc3.'],
  ['budapest-adler', 'Budapest Gambit: Adler', 'gambit', 'black', 'd4 Nf6 c4 e5 dxe5 Ng4', 'Lively knight jump hunting the e5 pawn back.', 'Return e5 cleanly for positional harmony.'],
  ['budapest-fajarowicz', 'Budapest: Fajarowicz', 'gambit', 'black', 'd4 Nf6 c4 e5 dxe5 Ne4', 'Tricky sideline aiming at rapid checks.', 'Answer simply with Nf3 or a3.'],
  ['albin-counter', 'Albin Countergambit', 'gambit', 'black', 'd4 d5 c4 e5', 'Fiery counter-strike establishing a sharp wedge pawn on d4.', 'Watch out for the sneaky Lasker Trap!'],
  ['blumenfeld', 'Blumenfeld Gambit', 'gambit', 'black', 'd4 Nf6 c4 e6 Nf3 c5 d5 b5', 'Bold Benko-style flank sacrifice seizing center.', 'Answer safely with Bg5 or dxe6.'],
  ['englund-gambit', 'Englund Gambit', 'viral', 'black', 'd4 e5 dxe5 Nc6', 'Notorious online trap opening hoping White blunders mate.', 'White gets a huge edge with Bf4, Nf3, and Nc3.'],

  // ================= VIRAL, TRAPS & FAMOUS GAMBITS =================
  ['trap-scholars-mate', 'Scholars Mate Attempt', 'viral', 'white', 'e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#', 'Famous 4-move mate targeting f7 directly.', 'Defend calmly with 2...Nc6 3.Bc4 g6! 4.Qf3 Nf6!'],
  ['trap-wayward-queen', 'Wayward Queen Attack', 'viral', 'white', 'e4 e5 Qh5', 'Early queen lunge hunting e5 and f7.', 'Defend e5 with 2...Nc6, then kick the queen with 3...g6!'],
  ['trap-fools-mate', 'Fools Mate', 'viral', 'black', 'f3 e5 g4 Qh4#', 'Shortest possible checkmate in chess.', 'Never push both f- and g-pawns before castling.'],
  ['trap-legal', 'Légal Trap', 'trap', 'white', 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#', 'Immortal queen sacrifice delivering knight/bishop checkmate.', 'Black avoids disaster by taking 5...dxe5 instead of Bxd1??'],
  ['trap-fishing-pole', 'Fishing Pole Trap', 'trap', 'black', 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Ng4', 'Baiting h3 to open the h-file for ...h5 and ...Qh4.', 'Do not grab hxg4 carelessly; play d4 or Re1.'],
  ['trap-blackburne', 'Blackburne Shilling Gambit', 'viral', 'black', 'e4 e5 Nf3 Nc6 Bc4 Nd4', 'Sneaky viral bait dangling e5 for a queen checkmate fork.', 'Punish cleanly with 4.Nxd4! exd4 5.O-O! never 4.Nxe5??'],
  ['trap-noahs-ark', 'Noahs Ark Trap', 'trap', 'black', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 exd4 Nxd4 Nxd4 Qxd4 c5 Qd5 Be6 Qc6+ Bd7 Qd5 c4', 'Classic bishop-trapping pawn roller in Ruy Lopez.', 'Avoid capturing on d4 prematurely when c5-c4 looms.'],
  ['trap-lasker', 'Albin: Lasker Trap', 'trap', 'black', 'd4 d5 c4 e5 dxe5 d4 e3 Bb4+ Bd2 dxe3 Bxb4 exf2+', 'Brilliant underpromotion trap winning White queen.', 'Answer 3...d4 with Nf3, never falling for Bb4+ tactics.'],
  ['trap-kieninger', 'Kieninger Trap', 'trap', 'black', 'd4 Nf6 c4 e5 dxe5 Ng4 Bf4 Nc6 Nf3 Bb4+ Nbd2 Qe7 a3 Ngxe5 axb4 Nd3#', 'Slick smothered-style mate exploiting pin on e2.', 'Avoid greedy axb4 when the e-file is pinned.'],
  ['trap-siberian', 'Siberian Trap', 'trap', 'black', 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 e6 Bc4 Qc7 O-O Nf6 Qe2 Ng4', 'Deadly Smith-Morra trap threatening ...Nd4 forks.', 'Stay alert on d4 and play h3/Bb3 proactively.'],
  ['trap-mortimer', 'Mortimer Trap', 'trap', 'black', 'e4 e5 Nf3 Nc6 Bb5 Nf6 d3 Ne7', 'Baiting Nxe5 into a sneaky c6 fork winning the knight.', 'Respond simply with Nc3 or c3, never Nxe5??'],
  ['trap-elephant', 'Elephant Trap (QGD)', 'trap', 'black', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5 Nxd5 Bxd8 Bb4+ Qd2 Bxd2+', 'Famous QGD trick exploiting a queen pin check.', 'Never capture Nxd5 when ...Bb4+ looms on the e1 king.'],
  ['trap-tarrasch', 'Tarrasch Trap', 'trap', 'white', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4 d4 b5 Bb3 d5 dxe5 Be6 c3 Be7 Nbd2 Nc5 Bc2 d4', 'Complex tactical skirmish around c5 and d4.', 'Double-check every tactic before committing pieces.'],
  ['trap-rubinstein', 'Rubinstein Trap (QGD)', 'trap', 'white', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 e3 c6 Nf3 Be7 Qc2 O-O Rd1 Re8 Bd3 dxc4 Bxc4', 'Subtle tactic punishing careless pawn grabs.', 'Verify piece safety on d5/h7.'],
  ['trap-halosar', 'Halosar Trap', 'trap', 'white', 'd4 d5 e4 dxe4 Nc3 Nf6 f3 exf3 Qxf3 Qxd4 Be3', 'Sneaky Blackmar-Diemer trap trapping the Black queen.', 'Black should decline queen greed and develop smoothly.'],
  ['trap-lazard', 'Lazard Gambit Trap', 'trap', 'black', 'd4 Nf6 Nd2 e5 dxe5 Ng4 h3 Ne3', 'Wild viral queen-trap sacrificing the knight on e3.', 'Avoid h3??; answer e4 or Ngf3 calmly.'],
  ['trap-monticelli', 'Monticelli Trap', 'trap', 'white', 'd4 Nf6 c4 e6 Nf3 Bb4+ Bd2 Bxd2+ Qxd2 b6 g3 Bb7 Bg2 O-O Nc3 Ne4 Qc2', 'Famous Bogo-Indian snare trapping the bishop.', 'Be ready for Ng5 threats against h7 and b7.'],
  ['trap-magnus-smith', 'Magnus Smith Trap', 'trap', 'white', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Bc4 Bg7 O-O O-O', 'Classic tactical trap motif against Sicilian Dragon f7/e6.', 'Always watch ...Nc6 and Be3 alignment.'],
  ['trap-englund-qe7', 'Englund Trap: Qe7-Qb4+', 'viral', 'black', 'd4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2 Bc3 Bb4', 'Most famous TikTok chess trap winning White b2/rook.', 'Refute cleanly with 5.Bf4 Qb4+ 6.Bd2 Qxb2 7.Nc3!'],
  ['trap-tennison', 'Tennison (ICBM) Gambit', 'viral', 'white', 'Nf3 d5 e4 dxe4 Ng5 Nf6 d3 exd3 Bxd3', 'Viral Intercontinental Ballistic Missile meme trap aiming at queen capture.', 'Defend smoothly with h6! or Nc6! denying Nxf7 tricks.'],
  ['trap-nakhmanson', 'Nakhmanson Gambit', 'viral', 'white', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Nc3 dxc3 Bxf7+', 'Flashy viral double sacrifice tearing open the center.', 'Refute accurately with ...d5! or ...Be7.'],
  ['trap-blackmar', 'Blackmar-Diemer Gambit', 'gambit', 'white', 'd4 d5 e4 dxe4 Nc3 Nf6 f3', 'Blood-and-thunder club gambit sacrificing pawn for fierce initiative.', 'Meet calmly with exf3 Nxf3 Bf5 or e5!'],
  ['trap-froms', 'Froms Gambit', 'gambit', 'black', 'f4 e5 fxe5 d6 exd6 Bxd6', 'Savage countergambit aiming for instant ...Qh4+ mate.', 'Never play g3?? blindly against Qh4+; prepare Nf3!'],
  ['trap-elephant-gambit', 'Elephant Gambit', 'gambit', 'black', 'e4 e5 Nf3 d5', 'Risky countergambit offering center pawn immediately.', 'Take 3.exd5 or 3.Nxe5 for a clean advantage.'],
  ['trap-latvian', 'Latvian Gambit', 'gambit', 'black', 'e4 e5 Nf3 f5', 'Wild romantic gambit in reverse blasting the f-file.', 'Punish cleanly with 3.Nxe5! Qf6 4.Nc4! or 3.Bc4!'],
  ['trap-rousseau', 'Rousseau Gambit', 'gambit', 'black', 'e4 e5 Nf3 Nc6 Bc4 f5', 'Aggressive Italian countergambit mirroring Schliemann.', 'Strike with 4.d4! or 4.d3! keeping solid structure.'],
  ['trap-irish', 'Irish Gambit', 'viral', 'white', 'e4 e5 Nf3 Nc6 Nxe5 Nxe5 d4', 'Questionable meme knight sacrifice for central pawns.', 'Retreat cleanly with Ng6 or Nc6 and keep the extra piece.'],
  ['trap-bongcloud', 'Bongcloud Attack', 'viral', 'white', 'e4 e5 Ke2', 'Iconic internet meme opening marching the king out on move 2.', 'Punish ruthlessly with central control, development, and checks.'],
  ['trap-double-bongcloud', 'Double Bongcloud', 'viral', 'both', 'e4 e5 Ke2 Ke7', 'Legendary mutual meme salute straight from online blitz.', 'Develop immediately with Nf3/d4 to regain sanity.'],
  ['trap-cow', 'Cow Opening', 'viral', 'white', 'e3 e5 b3 d5 Bb2 Nc6 g3 Nf6 d3', 'Playful viral setup shuffling knights behind pawns.', 'Control the center smoothly and attack early.'],
  ['trap-crab', 'Crab Opening', 'viral', 'white', 'a4 e5 h4 d5', 'Quirky pincer-shaped flank start conceding the entire center.', 'Occupy e5/d5 and punish wasted tempi.'],
  ['trap-cocacola', 'Coca-Cola Gambit', 'viral', 'white', 'g4 e5 f3 Qh4#', 'Notorious meme gambit inviting instant checkmate.', 'Never weaken both g- and f-diagonals simultaneously.'],
];

export const OPENING_BOOK: OpeningEntry[] = COMPACT_OPENINGS.map(
  ([id, name, category, side, line, description, counterTip]) => ({
    id,
    name,
    category,
    side,
    moves: line.trim().split(/\s+/),
    description,
    counterTip,
  })
);

const VIRAL_REFUTATION_IDS = new Set([
  'trap-scholars-mate',
  'trap-wayward-queen',
  'trap-fools-mate',
  'trap-englund-qe7',
  'englund-gambit',
  'petroff-stafford',
  'trap-blackburne',
  'trap-bongcloud',
  'trap-double-bongcloud',
  'trap-cocacola',
  'borg-basman',
  'grob-attack',
  'italian-jerome',
  'four-knights-halloween',
  'trap-irish',
]);

/**
 * Finds the deepest matching opening entry for the current SAN move history.
 */
export function matchOpeningFromHistory(history: string[]): OpeningEntry | null {
  if (history.length === 0) return null;
  let best: OpeningEntry | null = null;
  let bestLen = 0;

  for (const entry of OPENING_BOOK) {
    if (entry.moves.length > history.length) continue;
    let matches = true;
    for (let i = 0; i < entry.moves.length; i++) {
      if (entry.moves[i] !== history[i]) {
        matches = false;
        break;
      }
    }
    if (matches && entry.moves.length > bestLen) {
      best = entry;
      bestLen = entry.moves.length;
    }
  }

  // Also detect partial prefix match early in the opening (<= 8 plies)
  if (!best && history.length <= 8) {
    for (const entry of OPENING_BOOK) {
      if (entry.moves.length < history.length) continue;
      let prefixOk = true;
      for (let i = 0; i < history.length; i++) {
        if (entry.moves[i] !== history[i]) {
          prefixOk = false;
          break;
        }
      }
      if (prefixOk) {
        best = entry;
        break;
      }
    }
  }

  return best;
}

/**
 * Returns true if the current history is still strictly inside any book line (for Book move badge).
 */
export function isBookMoveAtHistory(history: string[]): boolean {
  if (history.length === 0 || history.length > 20) return false;
  for (const entry of OPENING_BOOK) {
    if (entry.moves.length < history.length) continue;
    let ok = true;
    for (let i = 0; i < history.length; i++) {
      if (entry.moves[i] !== history[i]) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

/**
 * Detects whether the opponent played a known cheap viral trap/meme opening so Denia can punish it.
 */
export function detectViralTrapToRefute(history: string[]): OpeningEntry | null {
  if (history.length === 0 || history.length > 12) return null;
  for (const entry of OPENING_BOOK) {
    if (!VIRAL_REFUTATION_IDS.has(entry.id)) continue;
    const checkLen = Math.min(history.length, entry.moves.length);
    if (checkLen < 2 && entry.moves.length >= 2) continue;
    let ok = true;
    for (let i = 0; i < checkLen; i++) {
      if (history[i] !== entry.moves[i]) {
        ok = false;
        break;
      }
    }
    if (ok && (history.length >= 2 || entry.moves.length === 1)) {
      return entry;
    }
  }
  return null;
}

/**
 * Selects the next book move tailored to bot strength:
 * - Denia/Master prioritizes sharp official lines (zero viral trash)
 * - Intermediate/Beginner occasionally picks viral traps/gambits for fun
 */
export function pickBookMoveForBot(
  history: string[],
  legalMoves: string[],
  tier: 'beginner' | 'intermediate' | 'master' | 'denia',
  preferredOpeningId?: string | null
): { move: string; entry: OpeningEntry } | null {
  if (history.length > 12 || legalMoves.length === 0) return null;

  // Follow preferred opening line first if still legal
  if (preferredOpeningId) {
    const pref = OPENING_BOOK.find((o) => o.id === preferredOpeningId);
    if (pref && pref.moves.length > history.length) {
      let ok = true;
      for (let i = 0; i < history.length; i++) {
        if (pref.moves[i] !== history[i]) {
          ok = false;
          break;
        }
      }
      const nextSan = pref.moves[history.length];
      if (ok && nextSan && legalMoves.includes(nextSan)) {
        return { move: nextSan, entry: pref };
      }
    }
  }

  const legalSet = new Set(legalMoves);
  const candidates: Array<{ move: string; entry: OpeningEntry; weight: number }> = [];

  for (const entry of OPENING_BOOK) {
    if (entry.moves.length <= history.length) continue;
    let ok = true;
    for (let i = 0; i < history.length; i++) {
      if (entry.moves[i] !== history[i]) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const nextMove = entry.moves[history.length];
    if (!nextMove || !legalSet.has(nextMove)) continue;

    let weight = 1;
    if (tier === 'denia') {
      if (entry.category === 'viral') continue;
      weight = entry.category === 'official' ? 5 : entry.category === 'gambit' ? 2 : 1;
    } else if (tier === 'master') {
      if (entry.category === 'viral') continue;
      weight = entry.category === 'official' ? 6 : 1;
    } else if (tier === 'intermediate') {
      weight = entry.category === 'official' ? 3 : entry.category === 'gambit' ? 2 : 1.5;
    } else {
      weight = entry.category === 'viral' || entry.category === 'trap' ? 2.5 : 1.5;
    }
    candidates.push({ move: nextMove, entry, weight });
  }

  if (candidates.length === 0) return null;
  const totalWeight = candidates.reduce((acc, c) => acc + c.weight, 0);
  let r = Math.random() * totalWeight;
  for (const c of candidates) {
    r -= c.weight;
    if (r <= 0) return { move: c.move, entry: c.entry };
  }
  const last = candidates[candidates.length - 1];
  return { move: last.move, entry: last.entry };
}

/**
 * Picks a sharp official opening ID for Denia anti-memorization at game start.
 */
export function pickRandomDeniaOpening(side: 'w' | 'b'): OpeningEntry {
  const pool = OPENING_BOOK.filter(
    (o) =>
      o.category === 'official' &&
      o.moves.length >= 4 &&
      (o.side === 'both' || (side === 'w' ? o.side === 'white' : o.side === 'black'))
  );
  if (pool.length === 0) return OPENING_BOOK[0];
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Builds concise opening context snippet injected into AI Coach system prompt.
 */
export function formatOpeningContextForAi(history: string[]): string | null {
  const entry = matchOpeningFromHistory(history);
  if (!entry) return null;
  return `Detected opening: ${entry.name} [${entry.category.toUpperCase()}]. Summary: ${entry.description} Counter tip: ${entry.counterTip}`;
}

export function getOpeningCategoryColor(category: OpeningCategory): string {
  switch (category) {
    case 'official':
      return '#1f5438';
    case 'gambit':
      return '#b45309';
    case 'trap':
      return '#9a3412';
    case 'viral':
      return '#7c3aed';
  }
}
