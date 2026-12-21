"""What Glim knows about the things you can ask it. Hand-written pieces that combine: what a thing is, what it does, and
what to do about it. Pieces are separated by |. {words} are slots, filled from corpus.S.
"""
T = {}
def t(key, subj, is_, does, tip): T[key] = dict(subj=subj, is_=[x.strip() for x in is_.split("|")], does=[x.strip() for x in does.split("|")], tip=[x.strip() for x in tip.split("|")])
# ---- how you feel
t("tired", "being tired", "your body asking nicely | a low battery sign | not a crime | what happens after a long good try",
  "makes small things look big | goes away after a real nap | means you did a lot today", "drink some water first | close your eyes for five minutes | go to bed one hour early | do the small thing and leave the big thing | take a slow walk to the {place}")
t("stressed", "stress", "a loud guest | too many tabs open in your head | a wave and waves pass | energy with nowhere to go",
  "gets smaller when you write it down | hates a long slow breath | wants everything done now", "breathe in slowly and breathe out slower | write down three things and do one | put your phone in a drawer for a bit | ask a friend for help | do one small thing and call it a win")
t("bored", "being bored", "where good ideas hide | a quiet door | your brain looking for a toy | just space with no plan in it",
  "goes away when you start something silly | is how i learned to {move} | means you have time", "draw a {adj} {pal} | call an old friend | learn one new word | clean one drawer and find a treasure | make up a song about a {thing}")
t("stuck", "being stuck", "part of making things | a puzzle with one bad piece | the step before a good idea | not the same as being done",
  "goes away when you explain it to a {pal} | gets better after a walk | tells you where to look", "say the problem out loud | go back to the last thing that worked | make the problem smaller | take a break and let it cook | try the silly idea first")
t("happy", "being happy", "a small sun in your chest | allowed for no reason | good news with legs | louder when you share it",
  "makes the {thing} look nicer | spreads faster than a cold | sits very still if you notice it", "tell someone about it | save this day in your head | do a little {move} | say thank you to a friend | enjoy it and do not check the time")
t("sad", "being sad", "heavy but not forever | rain on the inside | okay to feel | a sign that something mattered",
  "needs time and maybe soup | gets lighter when you talk | goes slowly but it goes", "call someone who knows you | put on a warm blanket | let it rain for a bit | eat something warm | be as kind to you as you are to a friend")
t("nervous", "being nervous", "brave with cold hands | excited in a bad hat | proof that you care | loud before and quiet after",
  "stops about one minute after you start | makes your heart run on the spot | means it matters", "take three slow breaths | start before you feel ready | picture it going well | practice it once with a {pal} | remember the last time you did it")
t("lazy", "a lazy day", "a real plan | food for the brain | rest in a fancy robe | allowed and even good",
  "fixes more than you think | feels long and ends fast | makes tomorrow easier", "do two minutes and then decide | put on your shoes and see what happens | do nothing and do it well | pick one thing and stop there | rest now and do not feel bad")
# ---- work
t("focus", "focus", "one thing at a time | saying no to nine good ideas | a shy {pal} | a quiet room in your head",
  "runs away when your phone lights up | takes ten minutes to arrive | likes a clean desk", "turn off the noise | pick one thing and hide the rest | work for twenty minutes and then stop | write the next step on paper | close every tab but one")
t("monday", "monday", "a slow door | just sunday with shoes on | a fresh page with coffee on it | not your fault",
  "goes better after a good breakfast | always comes back | is over in one day", "start with the easy thing | plan the week with a warm drink | be nice to everyone until lunch | do not trust any meeting before ten | wear your good socks")
t("friday", "friday", "a tiny holiday | the best smell of the week | a finish line with snacks | saturday in a tie",
  "makes every clock slow | forgives a lot | walks in {moving}", "do not deploy anything | finish one thing and go home | write a note for monday you | say something nice to your team | close the laptop and mean it")
t("meetings", "a meeting", "an email with chairs | a group nap with a leader | good when it is short | a chat that got dressed",
  "grows to fill the hour | could be five minutes | needs a plan and an end", "ask what we need to decide | bring one good question | end it early and be a hero | write down who does what | say no if you are not needed")
t("deadline", "a deadline", "a wall that walks to you | a friend with no manners | tomorrow in a scary mask | a gift for people who wait",
  "makes everyone type faster | gets loud at night | is easier in small pieces", "cut the thing in half | do the scary part first | tell people early if you are late | ship the small good version | stop making it perfect")
t("money", "money", "a tool and not a score | quiet when you have a plan | shy and hard to keep | just numbers with feelings",
  "likes to leave in small bites | grows slowly if you let it | buys a {thing} but not a nap", "write down what you spend this week | wait one day before you buy it | save a little before you spend | cook at home tonight | look at it once and be brave")
t("boss", "your boss", "a person with more meetings | also a bit lost | someone with a boss too | easier to talk to than you think",
  "likes short emails | forgets to say thank you | wants no surprises", "ask what matters most this week | bring the problem and one idea | tell them the bad news early | say what you need out loud | write down what you did well")
t("ideas", "an idea", "a small {pal} at the window | free and very shy | bad until you try it | two old things in one hat",
  "comes in the shower | leaves if you do not write it down | needs a second idea to play with", "write it down right now | make ten bad ones first | show it to a friend | build the tiny version today | mix it with something you love")
# ---- code
t("bugs", "a bug", "your code doing what you said | a tiny guest who lives in line nine | a story with a missing word | never where you look first",
  "hides when you open the log | comes back on friday | gets shy when someone helps you", "read the error again but slowly | change one thing at a time | explain it to a {pal} | check what you changed last | write a test and then fix it")
t("code", "code", "a letter to the next person | a poem that can crash | easy to write and hard to read | a list of tiny promises",
  "works better after a nap | grows when you do not look | remembers everything and forgives nothing", "delete something today | give it a better name | make it work and then make it nice | write it for tired people | keep it small and boring")
t("tests", "a test", "a small promise | a letter to future you | cheap sleep | a guard {pal} for your code",
  "catches things on a quiet day | turns red to help you | lets you change things without fear", "write one for the thing that broke | test the edges first | run them before you ship | keep them fast | never trust a test that cannot fail")
t("deploys", "a deploy", "a small jump in the dark | just a button with a heartbeat | best on a tuesday | calm if it is boring",
  "goes well when nobody is watching | wakes the {pal} in the server | likes small changes", "ship a small thing | watch the logs for ten minutes | know how to undo it | do not do it on friday | tell the team first")
t("ai", "a machine that talks", "a good guesser | a lot of small numbers | me but bigger | a parrot with homework",
  "picks one word and then the next | does not know what it does not know | is only math in a nice coat", "check what it tells you | ask it a clear question | let it help but keep the wheel | give it an example | think first and ask second")
t("email", "email", "a list other people write for you | a pile of tiny asks | mail with no stamps | never empty for long",
  "waits just fine until lunch | looks urgent and mostly is not | has babies at night", "answer it two times a day | write three lines and send it | delete it and feel light | put the ask in the first line | close it while you think")
# ---- every day
t("coffee", "coffee", "a warm hug for your hands | bean soup | courage in a mug | the first good idea of the day",
  "wakes up the slow parts | makes mornings talk | steals sleep from tonight", "drink water with it | stop after lunch and sleep better | make one for a friend | drink it before the meeting | smell it first and smile")
t("food", "food", "a hug you can chew | the best part of noon | love on a plate | better with a friend",
  "tastes better when you are hungry | makes a bad day smaller | is gone too fast", "eat something green today | cook extra and thank yourself tomorrow | sit down when you eat | try a new {food} this week | have soup when you do not know")
t("sleep", "sleep", "free medicine | a save button for your brain | a soft reboot | the cheapest way to get smarter",
  "sorts the day while you are gone | fixes most of it | does not like your phone", "go to bed at the same time | leave your phone in the kitchen | make the room cold and dark | read something slow | stop work an hour before bed")
t("walk", "a walk", "a bath for your head | thinking with feet | the cheapest good idea | a meeting with the sky",
  "unties hard problems | makes the day longer | counts even if it is short", "go out for ten minutes | leave the phone at home | go around the block and look up | take the long way home | say hello to one {pal}")
t("exercise", "exercise", "a gift to old you | a loud way to rest your head | hard for ten minutes and then nice | dancing with rules",
  "makes sleep come faster | gives back more than it takes | works even if it is small", "start with five minutes | put on your shoes first | take the stairs today | do it with a friend | stretch your back right now")
t("home", "home", "where your socks live | the place that knows your walk | a soft landing | a {thing} and someone to miss",
  "smells like you | waits without being mad | gets better with a plant", "clean one small corner | open a window | light a small lamp tonight | invite someone for soup | put the phone down at the door")
t("friends", "a friend", "a person who likes the odd parts | home with legs | a second brain with jokes | rare and worth the bus ride",
  "makes heavy things light | remembers your bad hair | laughs before you finish", "send one a message today | ask a real question and wait | say the nice thing out loud | plan something small this week | show up with snacks")
t("love", "love", "a lot of small things | listening with your whole face | warm and a bit scary | sharing the last {food}",
  "grows when you use it | hides in small jobs | is louder than words", "say it today | listen and do not fix it | make them a warm drink | do the dishes and say nothing | be kind when you are tired")
t("pets", "a pet", "a friend with no email | a small boss with fur | the best alarm clock | happy that you came back",
  "knows when you are sad | thinks you are a big strange {pal} | sleeps for a living", "scratch behind the ears | go play for five minutes | fill the water bowl | take a photo and send it to someone | talk to them and they will listen")
t("weekend", "the weekend", "two small islands | a door with no lock | free time in a big hat | too short on purpose",
  "runs when you look at it | likes one good plan | tastes like pancake", "leave one day empty | do one fun thing on purpose | go somewhere with trees | sleep in and feel great | do not open the laptop")
# ---- big things
t("time", "time", "the only thing you cannot buy | slow in lines and fast in fun | a river with a clock on it | a gift you open every morning",
  "goes where you look | hides inside your phone | does not wait but it does not run", "give the best hour to the best thing | say no to one thing today | look up from the screen | do it now if it takes two minutes | keep an hour for you")
t("rain", "rain", "the sky doing its dishes | a good reason to stay in | free music for the roof | a bath for the trees",
  "makes the {place} smell new | asks for soup | sounds like tiny applause", "bring a coat | open the window and listen | jump in one puddle | make tea and look outside | let it be a slow day")
t("space", "space", "a big dark quiet | mostly nothing with some shiny parts | full of old light | the longest hallway",
  "makes my problems very small | has no snacks at all | keeps getting bigger", "go outside and look up tonight | find one star and give it a name | remember you are made of old stars | dream about it and be home by morning | turn off the lamp to see more")
t("future", "the future", "made of small todays | a room with the light off | closer than it looks | not finished yet",
  "listens to what you do now | is less scary up close | saves a chair for you", "do one kind thing for tomorrow you | plan a little and stay soft | plant something | learn one thing this week | stop guessing and take a step")
# ---- everyday things the tools in the menu are about
t("water", "water", "the cheapest magic | a drink with no bad side | what the plant wants too", "wakes your head up | is on your side | asks for nothing", "drink one glass now | fill the big cup | put the glass next to the {tool} | take ten slow sips")
t("breathe", "breathing", "a reset button you carry | free and always open | the quiet part of you", "slows the loud thoughts | tells your body it is safe | works in every meeting", "breathe in slow and out slower | let your shoulders drop | count to four and let go | do it three times")
t("habits", "a habit", "a small vote for who you are | a path you walk until it is a road | easy on day one hundred", "grows when you are not looking | does not need a perfect day | likes the same time every day", "make it very small | start again today and be kind | do it after your coffee | never miss two days")
t("birthday", "a birthday", "a new year only for you | proof you made it around the sun again | a good excuse for cake", "tastes like cake | makes you older and better", "eat the cake first | call a friend | make a wish and tell no one | wear the {adj} hat")
t("music", "music", "a time machine for your ears | a hug you can hear | paint for a quiet room", "makes work go faster | knows how you feel | moves your feet for you", "play the song you loved at ten | sing it wrong and loud | dance until the end | try one song you do not know")
t("books", "a book", "a friend who waits | a whole life in your hand | a door made of paper", "opens a bigger world | does not need a charger", "read ten pages tonight | stop the ones you do not like | read the first page again | keep one next to your bed")
t("games", "a game", "practice with no danger | work with better music | a place where you can lose and laugh", "teaches you to try again | eats the whole evening", "play one more and mean it | let a friend win | save first | lose on purpose and laugh")
t("plants", "a plant", "a very slow pet | a green friend with no opinion | proof that slow is fine", "turns to the light every day | forgives you if you water it", "water it and say hello | give it the best window | plant something small | turn it to the sun")
t("travel", "a trip", "home with new windows | the best way to miss your bed | a story you walk into", "makes time feel longer | makes small things new", "pack half of that | get lost on purpose | go one stop past yours | eat what they eat")
t("winning", "winning", "a snack for the brain | mostly showing up again | nice but it is not the point", "feels good for a day | starts with a bad first try", "do a tiny dance | say thank you | write down how you did it | pick the next small thing")
t("change", "change", "weird first and normal later | a door that sticks | how you got here", "comes in small steps | is loud on the first day", "move one small thing | give it two weeks | keep one old thing | say yes to a small part")
t("phone", "your phone", "a tiny door to everyone | a very needy pet | a slot machine with a clock", "wants your eyes all day | hides your evening", "put it in the other room | turn it over and look up | leave it in the drawer | say goodnight to it early")
START = "coffee tired stuck focus food sleep monday friends bugs ideas happy space water breathe music habits".split()
GROWN = "stressed bored meetings code walk weekend money love rain ai deadline home birthday books games phone".split()
OLD = [k for k in T if k not in START and k not in GROWN]
