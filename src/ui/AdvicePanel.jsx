/**
 * AdvicePanel.jsx — rotating HUD panel: cycles forever through the tutorial
 * tips, the joke tips, city vitals, and a plain-English diagnosis of the
 * city's biggest current problem (Game.biggestProblem()).
 */

import { useEffect, useState } from 'react';

const ROTATE_MS = 7000;

const TUTORIAL_TIPS = [
  { id: 'road', text: 'Drag to draw a road — nothing works until it touches one.' },
  { id: 'tools', text: 'Press 1 / 2 / 3 / 4 to switch between Road, Build, Bulldoze and Inspect.' },
  { id: 'utilities', text: 'Every home and shop needs power and water — build a Generator and a Pump House early.' },
  { id: 'rent', text: 'Click a coin for an instant collection, or press C to collect every coin at once (5% fee).' },
  { id: 'decay', text: "Overdue rent loses value the longer it sits — don't let the Collect All button turn red." },
  { id: 'inspect', text: 'A building acting up? Inspect it — it explains exactly what it is missing.' },
  { id: 'grant', text: 'No game over: if cash goes negative, a one-off council grant is there while you recover.' },
];

const EXTRA_TIPS = [
  { id: 'extra001', text: 'HOUSEHOLDERS: Save money on expensive draught excluders by simply closing the window.' },
  { id: 'extra002', text: 'SHOPPERS: Avoid queues at the supermarket by arriving before everyone else.' },
  { id: 'extra003', text: 'GARDENERS: Make your garden look bigger by moving the fence further away.' },
  { id: 'extra004', text: 'TELEVISION VIEWERS: If you cannot find the remote control, try looking in the place where you last used it.' },
  { id: 'extra005', text: 'CHEFS: Save washing-up by cooking everything in the same pan, including the pudding.' },
  { id: 'extra006', text: 'PARENTS: Stop children asking for pocket money by giving them some.' },
  { id: 'extra007', text: 'CAT OWNERS: If your cat brings you a dead mouse, simply leave it another one as a tip.' },
  { id: 'extra008', text: 'LIBRARIANS: Keep customers quiet by replacing all the books with ones about mime.' },
  { id: 'extra009', text: 'HOLIDAYMAKERS: Avoid losing your luggage at the airport by travelling without any.' },
  { id: 'extra010', text: 'CYCLISTS: Make your bicycle go faster by getting someone else to ride it.' },

  { id: 'extra011', text: 'HOUSEHOLDERS: If the vacuum cleaner stops working, check that it is plugged into the television.' },
  { id: 'extra012', text: 'DINERS: Save money on expensive restaurant desserts by asking for a photograph of one.' },
  { id: 'extra013', text: 'STUDENTS: If you cannot remember the answer in an exam, write down the question very neatly.' },
  { id: 'extra014', text: 'DOG OWNERS: Teach your dog to fetch the newspaper by first teaching the newspaper to throw itself.' },
  { id: 'extra015', text: 'OFFICE WORKERS: Avoid boring meetings by scheduling them for yesterday.' },
  { id: 'extra016', text: 'SHOPPERS: If you cannot afford something, simply look at it until you feel better.' },
  { id: 'extra017', text: 'MOTORISTS: Save money on car parking by leaving your car at home and walking.' },
  { id: 'extra018', text: 'GARDENERS: Make your lawn look greener by painting it a different shade of green.' },
  { id: 'extra019', text: 'CHILDREN: If your parents tell you to clean your room, start with the television.' },
  { id: 'extra020', text: 'SLEEPERS: If you have trouble getting to sleep, try counting sheep until you reach a number you like.' },

  { id: 'extra021', text: 'PHOTOGRAPHERS: Improve your holiday snaps by taking photographs somewhere interesting.' },
  { id: 'extra022', text: 'FISHERMEN: If the fish aren\'t biting, try offering them a biscuit instead.' },
  { id: 'extra023', text: 'WALKERS: Save money on expensive walking boots by staying at home.' },
  { id: 'extra024', text: 'BATHERS: Save water by having a bath with someone who has already had one.' },
  { id: 'extra025', text: 'OFFICE WORKERS: Make your desk look tidy by putting everything on someone else\'s desk.' },
  { id: 'extra026', text: 'BIRTHDAY PARTIES: Save money on candles by simply asking the birthday person to make a wish without them.' },
  { id: 'extra027', text: 'HOMEOWNERS: Make your house look more expensive by putting a small price tag on the front door.' },
  { id: 'extra028', text: 'READERS: If you find a book boring, skip to the end and see if it gets any better.' },
  { id: 'extra029', text: 'MUSICIANS: Save money on expensive piano lessons by buying a keyboard with fewer keys.' },
  { id: 'extra030', text: 'PICNICKERS: Keep ants away from your sandwiches by having your picnic somewhere else.' },

  { id: 'extra031', text: 'TEACHERS: Make your lessons more interesting by pretending to be surprised when the students get the answers right.' },
  { id: 'extra032', text: 'SHOPKEEPERS: Increase sales by putting a sign in the window saying everything is free. Remember to remove it afterwards.' },
  { id: 'extra033', text: 'BAKERS: Make your cakes look bigger by using smaller plates.' },
  { id: 'extra034', text: 'RUNNERS: Improve your running speed by running away from someone who is faster than you.' },
  { id: 'extra035', text: 'GAMERS: If you keep losing at computer games, try playing against someone who is worse than you.' },
  { id: 'extra036', text: 'NEIGHBOURS: Avoid awkward conversations over the garden fence by building a taller fence.' },
  { id: 'extra037', text: 'HOTEL GUESTS: Make your hotel room feel more like home by complaining about the breakfast.' },
  { id: 'extra038', text: 'BIRDWATCHERS: If you cannot identify a bird, simply ask it what it is.' },
  { id: 'extra039', text: 'CAMPERS: Avoid having to put up a tent by booking a hotel.' },
  { id: 'extra040', text: 'DRIVERS: If your car clock is wrong, simply drive until it is the right time.' },

  { id: 'extra041', text: 'CLEANERS: Save time dusting ornaments by removing all the ornaments.' },
  { id: 'extra042', text: 'PARENTS: Encourage children to eat vegetables by telling them that broccoli is actually a tiny tree.' },
  { id: 'extra043', text: 'POSTMEN: Avoid getting bitten by dogs by delivering the letters when the dogs are out.' },
  { id: 'extra044', text: 'SHOPPERS: If you cannot decide between two pairs of shoes, buy the cheaper pair and spend the difference on socks.' },
  { id: 'extra045', text: 'SWIMMERS: Improve your swimming by practising in water.' },
  { id: 'extra046', text: 'ASTRONOMERS: If you cannot find the moon, wait until it comes back.' },
  { id: 'extra047', text: 'CINEMAGOERS: Avoid paying for expensive cinema popcorn by eating all your popcorn before you arrive.' },
  { id: 'extra048', text: 'DOG WALKERS: If your dog refuses to walk, try taking it somewhere it wants to go.' },
  { id: 'extra049', text: 'COMPUTER USERS: If your computer is running slowly, try encouraging it with a little whistle.' },
  { id: 'extra050', text: 'HOUSEHOLDERS: Save money on expensive curtains by simply closing your eyes.' },

  { id: 'extra051', text: 'FARMERS: If your cows are unhappy, remind them that the grass is always greener on the other side.' },
  { id: 'extra052', text: 'HAIRDRESSERS: Save money on shampoo by only washing the bits of hair people can see.' },
  { id: 'extra053', text: 'OFFICE WORKERS: If you are late for work, arrive earlier the following day.' },
  { id: 'extra054', text: 'CHILDREN: Get out of doing the washing-up by volunteering to dry the dishes.' },
  { id: 'extra055', text: 'COOKS: If your soup is too hot, leave it until it isn\'t.' },
  { id: 'extra056', text: 'TOURISTS: Avoid getting lost in a foreign city by staying in your hotel room.' },
  { id: 'extra057', text: 'GOLFERS: Improve your score by playing fewer holes.' },
  { id: 'extra058', text: 'PARENTS: If your children keep losing their socks, buy them shoes instead.' },
  { id: 'extra059', text: 'POSTMEN: Save money on postage by sending people a picture of their letter.' },
  { id: 'extra060', text: 'SHOPPERS: If you forget your shopping list, simply buy everything in the supermarket.' },

  { id: 'extra061', text: 'WEDDING GUESTS: Avoid embarrassing yourself on the dance floor by sitting down until the music stops.' },
  { id: 'extra062', text: 'GARDENERS: If weeds keep growing, try asking them politely to stop.' },
  { id: 'extra063', text: 'DRIVERS: If you miss your turning, simply carry on until you reach another one.' },
  { id: 'extra064', text: 'TELEVISION VIEWERS: Make programmes last longer by watching them twice.' },
  { id: 'extra065', text: 'SCHOOLCHILDREN: Make your homework look more impressive by using a ruler.' },
  { id: 'extra066', text: 'BATHROOM USERS: Save money on expensive air fresheners by opening the window.' },
  { id: 'extra067', text: 'COLLECTORS: Save money collecting rare stamps by collecting ordinary ones instead.' },
  { id: 'extra068', text: 'PARENTS: If your children complain about being bored, give them a very interesting household chore.' },
  { id: 'extra069', text: 'MOTORISTS: Make your car appear more powerful by giving it a name like Thunderbolt.' },
  { id: 'extra070', text: 'SHOPPERS: Avoid impulse buying by leaving your wallet at home.' },

  { id: 'extra071', text: 'LIBRARY USERS: If you cannot find a book, try looking on the shelf.' },
  { id: 'extra072', text: 'BEEKEEPERS: Avoid getting stung by bees by becoming a beekeeper somewhere else.' },
  { id: 'extra073', text: 'CINEMAGOERS: If you arrive late for a film, ask someone to rewind it.' },
  { id: 'extra074', text: 'HOUSEHOLDERS: Make your kitchen look bigger by moving the fridge into the garden.' },
  { id: 'extra075', text: 'MOUNTAIN CLIMBERS: Save energy on the way up by starting at the top.' },
  { id: 'extra076', text: 'DOG OWNERS: If your dog keeps barking at the postman, ask the postman to wear a different uniform.' },
  { id: 'extra077', text: 'MUSICIANS: If you cannot play a musical instrument, try playing it badly. At least you will be playing it.' },
  { id: 'extra078', text: 'PARENTS: Avoid arguments about bedtime by letting your children stay up until they fall asleep.' },
  { id: 'extra079', text: 'HOUSEHOLDERS: If your clock stops, simply look at another one.' },
  { id: 'extra080', text: 'FISHKEEPERS: Keep your fish entertained by telling them about life above water.' },

  { id: 'extra081', text: 'RESTAURANT OWNERS: Save money on menus by asking customers what they would like to eat.' },
  { id: 'extra082', text: 'JOGGERS: If you get tired halfway through a run, finish the other half tomorrow.' },
  { id: 'extra083', text: 'STUDENTS: Improve your spelling by using words you know how to spell.' },
  { id: 'extra084', text: 'CAMPERS: Avoid getting lost in the woods by taking a tree identification book and recognising where you are.' },
  { id: 'extra085', text: 'GARDENERS: Make your flowers last longer by never picking them.' },
  { id: 'extra086', text: 'DRIVERS: If your windscreen gets dirty, simply look through the clean bits.' },
  { id: 'extra087', text: 'SHOPPERS: Avoid paying for carrier bags by carrying your shopping in your hands.' },
  { id: 'extra088', text: 'CHILDREN: If you want your parents to buy you a pet, start by looking after them.' },
  { id: 'extra089', text: 'OFFICE WORKERS: Make your computer look busy by opening several windows and looking confused.' },
  { id: 'extra090', text: 'COOKS: If you burn your toast, simply scrape off the black bits and call it charcoal.' },

  { id: 'extra091', text: 'HOLIDAYMAKERS: Avoid sunburn by holidaying somewhere without a sun.' },
  { id: 'extra092', text: 'CAT OWNERS: If your cat ignores you, try pretending to be a dog. It will ignore you differently.' },
  { id: 'extra093', text: 'SHOPKEEPERS: Make your shop seem popular by putting a queue outside it.' },
  { id: 'extra094', text: 'READERS: If you fall asleep while reading, put a bookmark in your dream.' },
  { id: 'extra095', text: 'MOTORISTS: Save money on expensive car washes by waiting until it rains.' },
  { id: 'extra096', text: 'PARENTS: Encourage children to tidy their rooms by hiding their favourite things in the mess.' },
  { id: 'extra097', text: 'PHOTOGRAPHERS: If everyone looks miserable in your photographs, ask them to imagine they are having their photograph taken.' },
  { id: 'extra098', text: 'BIRDWATCHERS: Make birdwatching easier by watching birds that are sitting still.' },
  { id: 'extra099', text: 'OFFICE WORKERS: If your stapler is missing, try using a paperclip. It will be disappointed, but it will cope.' },
  { id: 'extra100', text: 'HOUSEHOLDERS: Keep your house warm in winter by turning the heating on before you get cold.' },

  { id: 'extra101', text: 'GOLFERS: If your ball lands in a pond, consider taking up a sport played on dry land.' },
  { id: 'extra102', text: 'SHOPPERS: Save money on expensive designer labels by wearing clothes inside out.' },
  { id: 'extra103', text: 'CHILDREN: If you cannot reach the biscuit tin, try asking someone taller.' },
  { id: 'extra104', text: 'GARDENERS: Stop birds eating your strawberries by growing something they don\'t like.' },
  { id: 'extra105', text: 'TEACHERS: If your students keep asking what time it is, remove all the clocks.' },
  { id: 'extra106', text: 'DRIVERS: If your car radio cannot pick up your favourite station, try moving to another town.' },
  { id: 'extra107', text: 'DINERS: Avoid getting food stuck in your teeth by eating soup.' },
  { id: 'extra108', text: 'HOUSEHOLDERS: Make your sofa more comfortable by sitting on it.' },
  { id: 'extra109', text: 'ANIMAL LOVERS: If you find a hedgehog in your garden, resist the temptation to use it as a hairbrush.' },
  { id: 'extra110', text: 'PARENTS: Make family photographs more exciting by taking them when everyone is looking.' },

  { id: 'extra111', text: 'MOTORISTS: If you cannot remember where you parked, try remembering where you last saw your car.' },
  { id: 'extra112', text: 'SHOPPERS: If a supermarket trolley has a wonky wheel, simply walk in a circle and pretend you are on a roundabout.' },
  { id: 'extra113', text: 'SLEEPERS: If your pillow is uncomfortable, turn it over. If that doesn\'t work, try turning your head.' },
  { id: 'extra114', text: 'COMPUTER USERS: Make your password more secure by writing it down and hiding the paper somewhere really difficult to find.' },
  { id: 'extra115', text: 'FARMERS: Save money on expensive scarecrows by hiring a very frightened person.' },
  { id: 'extra116', text: 'CINEMAGOERS: If you cannot understand the plot, ask the person next to you to explain it during the loud bits.' },
  { id: 'extra117', text: 'CHILDREN: Make your school bag lighter by leaving your homework at home.' },
  { id: 'extra118', text: 'COOKS: If your recipe calls for a pinch of salt, make sure you don\'t use your whole hand.' },
  { id: 'extra119', text: 'GARDENERS: If your plants keep dying, try watering them before they die.' },
  { id: 'extra120', text: 'OFFICE WORKERS: Make your tea break last longer by drinking your tea very slowly.' },

  { id: 'extra121', text: 'DOG OWNERS: If your dog eats your homework, give it a lower mark.' },
  { id: 'extra122', text: 'TRAVELLERS: Save money on expensive suitcases by putting your clothes on before leaving home.' },
  { id: 'extra123', text: 'SHOPPERS: If you cannot find what you are looking for, ask someone who works there. They may know.' },
  { id: 'extra124', text: 'HOUSEHOLDERS: Make your bedroom look tidier by switching off the lights.' },
  { id: 'extra125', text: 'MUSICIANS: If you keep forgetting the words to a song, write them down and sing from the paper.' },
  { id: 'extra126', text: 'PARENTS: If your children keep fighting over the television, buy them a second television and give them something else to fight about.' },
  { id: 'extra127', text: 'CYCLISTS: If your bicycle has a flat tyre, avoid riding on it until it gets better.' },
  { id: 'extra128', text: 'BAKERS: If your bread doesn\'t rise, try standing it on a chair.' },
  { id: 'extra129', text: 'BATHERS: Make your bath more relaxing by removing the rubber ducks before getting in.' },
  { id: 'extra130', text: 'TELEVISION VIEWERS: If you don\'t like the programme, change channels. If you don\'t like any of them, turn the television off and enjoy the silence.' },

  { id: 'extra131', text: 'POSTMEN: If you cannot find a house, look for the number on the front.' },
  { id: 'extra132', text: 'SHOPPERS: Avoid buying things you don\'t need by only buying things you do need.' },
  { id: 'extra133', text: 'CAMPERS: Keep your tent dry by camping indoors.' },
  { id: 'extra134', text: 'HOUSEHOLDERS: If your door squeaks, try oiling the hinges instead of shouting at it.' },
  { id: 'extra135', text: 'CHILDREN: If your parents tell you to stop making a noise, try making a quieter one.' },
  { id: 'extra136', text: 'MOTORISTS: If you are stuck in traffic, consider that you may be part of the problem.' },
  { id: 'extra137', text: 'GARDENERS: Make your garden more colourful by planting flowers instead of bricks.' },
  { id: 'extra138', text: 'DINERS: If you cannot decide what to order, ask the waiter what they are having. Then order something else.' },
  { id: 'extra139', text: 'COMPUTER USERS: If you accidentally delete an important file, try looking for it in the bin. Not the kitchen bin.' },
  { id: 'extra140', text: 'SCHOOLCHILDREN: If you forget your pencil, borrow one. If you forget your ruler, draw a straight line with your finger.' },

  { id: 'extra141', text: 'CAT OWNERS: If your cat sits on your newspaper, buy another newspaper. It will sit on that one too.' },
  { id: 'extra142', text: 'HOLIDAYMAKERS: Make your holiday photographs look more exotic by including a palm tree, even if you are in Blackpool.' },
  { id: 'extra143', text: 'OFFICE WORKERS: If you cannot find the person responsible for something, arrange a meeting to find out who they are.' },
  { id: 'extra144', text: 'SHOPKEEPERS: Keep your shop clean by encouraging customers to take their shoes off at the door.' },
  { id: 'extra145', text: 'RUNNERS: If you are being overtaken by a snail, consider changing your sport.' },
  { id: 'extra146', text: 'PARENTS: Stop your children eating sweets before dinner by serving sweets for dinner.' },
  { id: 'extra147', text: 'GOLFERS: If you cannot find your golf ball, try looking in the direction you hit it.' },
  { id: 'extra148', text: 'HOUSEHOLDERS: Save money on expensive alarm clocks by asking a neighbour to shout through the letterbox.' },
  { id: 'extra149', text: 'FISHERMEN: Make your fishing stories more believable by catching an actual fish.' },
  { id: 'extra150', text: 'READERS: If you have difficulty finishing a book, try starting at the beginning.' },

  { id: 'extra151', text: 'DRIVERS: If your satnav tells you to turn left and you want to turn right, try explaining your reasons to it.' },
  { id: 'extra152', text: 'GARDENERS: If your compost heap smells, stop inviting people round to admire it.' },
  { id: 'extra153', text: 'SHOPPERS: If you find a bargain, buy it immediately. If you don\'t need it, give it to someone who does.' },
  { id: 'extra154', text: 'DOG OWNERS: Keep your dog entertained by hiding its lead. Then watch it find it.' },
  { id: 'extra155', text: 'CHILDREN: If you are told to go outside and play, take your favourite chair with you.' },
  { id: 'extra156', text: 'COOKS: If your cake is lopsided, simply turn the plate until it looks straight.' },
  { id: 'extra157', text: 'OFFICE WORKERS: If you are bored at work, try looking busy. You might fool yourself.' },
  { id: 'extra158', text: 'CINEMAGOERS: Make a scary film less frightening by watching it with someone who is even more frightened than you.' },
  { id: 'extra159', text: 'HOUSEHOLDERS: Keep your fridge tidy by only buying food that fits neatly on the shelves.' },
  { id: 'extra160', text: 'MOTORISTS: Avoid getting lost by always following someone who looks as though they know where they are going.' },

  { id: 'extra161', text: 'BIRDWATCHERS: If you spot a rare bird, don\'t tell anyone until you have checked that it isn\'t a pigeon.' },
  { id: 'extra162', text: 'STUDENTS: Save money on expensive highlighters by reading the important bits twice.' },
  { id: 'extra163', text: 'PARENTS: If your children keep asking for a pony, buy them a rocking horse and tell them it is on holiday.' },
  { id: 'extra164', text: 'SHOPPERS: Avoid carrying heavy shopping by buying only lightweight things, such as feathers.' },
  { id: 'extra165', text: 'HOUSEHOLDERS: If your carpet is dirty, simply put a rug over the dirty bit. If the rug is dirty, put another rug over it.' },
  { id: 'extra166', text: 'CYCLISTS: Make your bicycle look more expensive by giving it a complicated name.' },
  { id: 'extra167', text: 'DINERS: If your food arrives cold, simply wait until it reaches room temperature.' },
  { id: 'extra168', text: 'CAMPERS: Avoid wild animals stealing your food by keeping it somewhere they cannot reach. Such as a supermarket.' },
  { id: 'extra169', text: 'COMPUTER USERS: If your mouse stops working, try giving it some cheese.' },
  { id: 'extra170', text: 'GARDENERS: Make your garden look bigger by inviting someone with a smaller garden round.' },

  { id: 'extra171', text: 'TEACHERS: If students keep forgetting their homework, remind them that their memories are free.' },
  { id: 'extra172', text: 'MOTORISTS: Save money on expensive air conditioning by opening the window and pretending it is air conditioning.' },
  { id: 'extra173', text: 'SHOPPERS: If you cannot find your car in the car park, look for a car that looks like yours.' },
  { id: 'extra174', text: 'ANIMAL LOVERS: If a duck follows you home, don\'t panic. It probably knows where it is going.' },
  { id: 'extra175', text: 'HOUSEHOLDERS: If you lose your glasses, put on another pair and look for them.' },
  { id: 'extra176', text: 'OFFICE WORKERS: If you accidentally send an email to the wrong person, simply send another email explaining the first one.' },
  { id: 'extra177', text: 'CHILDREN: If you want to impress your friends, learn to spell Mississippi without looking it up.' },
  { id: 'extra178', text: 'HOLIDAYMAKERS: Save money on expensive postcards by taking a photograph of one and sending it to your friends.' },
  { id: 'extra179', text: 'COOKS: If your spaghetti is too long, cut it in half. If it is too short, buy longer spaghetti.' },
  { id: 'extra180', text: 'PARENTS: If your children keep asking where babies come from, tell them to look in the family photograph album.' },

  { id: 'extra181', text: 'GOLFERS: If you keep hitting the ball into the rough, try aiming for the fairway.' },
  { id: 'extra182', text: 'SHOPKEEPERS: Avoid shoplifters by putting everything behind the counter. This will also discourage ordinary shoppers.' },
  { id: 'extra183', text: 'HOUSEHOLDERS: If you cannot find the TV remote, use the buttons on the television. They haven\'t gone anywhere.' },
  { id: 'extra184', text: 'DOG OWNERS: If your dog keeps digging holes in the garden, plant the flowers somewhere else.' },
  { id: 'extra185', text: 'STUDENTS: If you have forgotten what the teacher said, ask another student. They will probably have forgotten too.' },
  { id: 'extra186', text: 'DINERS: Avoid spilling soup by eating it with a spoon rather than a fork.' },
  { id: 'extra187', text: 'MOTORISTS: Make your car look faster by parking it next to a slower-looking car.' },
  { id: 'extra188', text: 'GARDENERS: If you have too many snails in your garden, invite some birds round for dinner.' },
  { id: 'extra189', text: 'OFFICE WORKERS: Avoid getting ink on your fingers by using a computer instead of a fountain pen.' },
  { id: 'extra190', text: 'CHILDREN: If you are asked to count to ten, make sure you start with one. Otherwise you will be there all day.' },

  { id: 'extra191', text: 'HOUSEHOLDERS: If your washing machine makes a strange noise, turn the television up until you cannot hear it.' },
  { id: 'extra192', text: 'SHOPPERS: If you see someone you know in the supermarket, pretend to be comparing prices until they have gone.' },
  { id: 'extra193', text: 'FISHERMEN: If you catch a very small fish, take a photograph of it from very close up.' },
  { id: 'extra194', text: 'PARENTS: If your children refuse to go to bed, tell them the morning starts earlier for people who stay up late.' },
  { id: 'extra195', text: 'COMPUTER USERS: If your printer refuses to print, try asking it nicely. It probably hasn\'t had a very good day.' },
  { id: 'extra196', text: 'GARDENERS: Save money on expensive garden furniture by inviting your guests to sit on the lawn.' },
  { id: 'extra197', text: 'TRAVELLERS: If you miss your train, don\'t worry. There will probably be another one, unless it was the last one.' },
  { id: 'extra198', text: 'TELEVISION VIEWERS: If you cannot remember the name of an actor, wait until the credits. They will tell you eventually.' },
  { id: 'extra199', text: 'HOUSEHOLDERS: Keep your kitchen knives sharp by never using them.' },
  { id: 'extra200', text: 'EVERYONE: If you have nothing useful to say, take comfort in knowing that you are probably not alone.' }
];

const ALL_TIPS = [
  ...TUTORIAL_TIPS,
  ...EXTRA_TIPS
];

// Cycles tip -> stats -> advice -> tierProgress -> tip -> ... forever; every
// Nth tick advances to the next tip, looping back to the start once they've
// all been shown so the joke tips keep coming back around rather than
// vanishing after one viewing. tierProgress drops out of the rotation once
// there's no next tier left to report on (see AdvicePanel's slideTypes).
const SLIDE_TYPES_WITH_TIER_PROGRESS = ['tip', 'stats', 'advice', 'tierProgress'];
const SLIDE_TYPES_AT_MAX_TIER = ['tip', 'stats', 'advice'];

/**
 * @param {Object} props
 * @param {import('../engine/Game.js').Game} props.game
 * @param {number} props.population
 * @param {number} props.cash
 * @param {number} props.avgHappiness
 */
export default function AdvicePanel({ game, population, cash, avgHappiness }) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), ROTATE_MS);
    return () => clearInterval(id);
  }, []);

  const tierProgressText = game.tierProgress();
  const slideTypes = tierProgressText ? SLIDE_TYPES_WITH_TIER_PROGRESS : SLIDE_TYPES_AT_MAX_TIER;
  const type = slideTypes[tick % slideTypes.length];
  const tip = ALL_TIPS[Math.floor(tick / slideTypes.length) % ALL_TIPS.length];

  return (
    <div className="advice-panel" aria-live="polite">
      <div key={`${type}-${tick}`} className="advice-panel__slide">
        {type === 'tip' && (
          <>
            <span className="advice-panel__label">Tip</span>
            <p>{tip.text}</p>
          </>
        )}
        {type === 'stats' && (
          <>
            <span className="advice-panel__label">STATUS</span>
            <p>
              Population {population} · £{cash.toLocaleString()} · Happiness {avgHappiness}%
              <br />
              Migration this week: {game.weekAccumMoveIns - game.weekAccumMoveOuts >= 0 ? '+' : ''}
              {game.weekAccumMoveIns - game.weekAccumMoveOuts} ({game.weekAccumMoveIns} in, {game.weekAccumMoveOuts} out)
            </p>
          </>
        )}
        {type === 'advice' && (
          <>
            <span className="advice-panel__label">Advice</span>
            <p>{game.biggestProblem()}</p>
          </>
        )}
        {type === 'tierProgress' && (
          <>
            <span className="advice-panel__label">Next tier</span>
            <p>{tierProgressText}</p>
          </>
        )}
      </div>
    </div>
  );
}
