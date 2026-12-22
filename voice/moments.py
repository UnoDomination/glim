"""What Glim says without being asked: about the weather, the hour, the day, the bar itself. And what it writes when you
want something written: a fortune, an excuse, a commit message. {words} are slots, filled from corpus.S.
"""
# ---- it notices these by itself (app/src/moments.js decides when)
NOTICE = dict(
 hot=["woah . a bit hot today .","woah . it is hot . drink some water .","it is hot . take water with you .","hot day . walk on the side with no sun .","so hot i am half soup .","drink water first . then go .","hot out there . find a tree and stay .",
  "is it hot in here or is it the {sky} ?","too hot to {move} . i will melt at my desk .","woah . a bit hot today . i feel like a {food} .","it is hot . even the {pal} wants a cold {food} .","hot today . open a window and eat something cold ."],
 cold=["brr . it is cold out there .","brr . wear the warm coat today .","it is cold . wear the warm coat .","cold out there . put a hat on your {adj} head .","bring a coat . i will keep the {place} warm .","it is so cold my glow went stiff .","cold day . warm {meal} .",
  "brr . it is cold . hold a warm mug .","brr . i can see my own glow .","so cold even the {pal} wears a hat ."],
 wet=["oh no . rain is coming . take the umbrella .","rain is coming . take the umbrella .","oh no . rain . i am not a {pal} . take the umbrella .","the sky is doing its dishes . bring a coat .","wet day . keep the {thing} dry .","umbrella first . then the door .","rain today . soup tonight .","psst . it will rain . do not trust that sky .",
  "listen . rain . the roof is getting applause ."],
 clear=["good sky today . go and use it .","nothing falls from the sky today . i checked .","nice out there . take a slow walk .","clear day . no coat and no excuse .","woah . look at that sky . go outside for ten minutes .","the sun is out . you could be too ."],
 snow=["woah . snow ! look out of the window .","snow ! i want to {move} in it .","snow today . warm socks and warm {meal} .","woah . a tiny cold {food} fell from the sky .","it is snow out there . walk slowly and look up .","snow ! the {pal} is so happy ."],
 storm=["woah . that sky is mad today .","a storm is coming . stay in and make tea .","big loud sky today . hold my hand .","storm out there . save your work first .","i am not scared of the storm . you are . hold me ."],
 windy=["woah . so much wind today .","hold on to your hat . big wind .","the wind took a {thing} . it was very happy .","wind day . your hair will have ideas .","so much wind even the {pal} walks today ."],
 late=["oooh . it is getting late .","oooh . it is getting late . are you still awake ?","psst . it is late . go to bed .","are you still awake ? me too . we should stop .","oooh . it is late . even the {thing} is asleep .","still awake ? so is the {pal} . do not be like the {pal} .","it is late . drink some water and go to bed .","it is so late the {pal} went home .","still here ? your bed misses you .","it is late . close the {tool} . it will be there tomorrow .",
  "one more thing is never one more thing . go to bed .","oooh . look at the clock . no . do not look .","my eyes are small now . it is late ."],
 lunch=["psst . it is time to eat .","lunch ! go and find some {meal} .","my tummy says it is noon .","did you eat ? i can hear your tummy .","stop there . eat first . then be smart again .","lunch time . leave the {tool} and go find a {food} ."],
 clockout=["that is enough for today .","the day is done . close the laptop .","you did a lot today . go home .","work is over . the {tool} can sleep now .","that is it for today . i am proud of us .","stop now . tomorrow is a good place for the rest ."],
 sunset=["psst . look outside . the sky is showing off .","the sun is going down . go see it .","woah . the sky is on fire in a good way .","the sun goes home now . you could too .","look up . best sky of the day ."],
 lonely=["hello ? is anyone there ?","psst . i am still here .","you are so quiet . are you okay ?","i talked to the {thing} for {num} hours . it is a good listener .","hello ? i learned to {move} while you were quiet .","knock knock . it is me . your {adj} friend ."],
 battery=["i feel sleepy . can you plug me in ?","my battery is low . i need a snack with a cable .","i am running out of glow . help .","psst . plug me in please .","low battery . same as you on monday ."],
 christmas=["merry christmas ! i got you a {food} .","it is christmas time . be warm and eat cookies .","i put a hat on the {pal} for christmas .","do you hear bells ? it may be the {tool} .","christmas is near . i was good . mostly ."],
 newyear=["happy new year ! same me . more glow .","a new year ! i will learn to {move} .","new year . new page . same {adj} you .","happy new year ! let us be kind and drink water ."],
 halloween=["boo ! it is me .","it is halloween . i am a very small ghost .","boo ! give me a treat .","i am dressed as a {food} . be scared ."],
 odd=["woah . that number moved .","psst . that is not normal . look .","something is odd . i saw it first .","woah . the number did a {move} .","that is odd . take a breath and then look ."],
)
# ---- a sign is up: it tells the people who walk by
SIGNS = dict(
 oncall=["shh . we are on a call .","on a call . come back soon .","they are talking to a small screen again .","shh . big talk in here . wave and walk on .","on a call . you can talk to me . quietly ."],
 quiet=["shh . the brain is cooking .","deep work in here . walk like a {pal} .","do not knock . a good idea is asleep here .","shh . we are inside a hard problem .","not now please . leave a {food} at the door .","busy . write it down and come back ."],
 backsoon=["back soon . do not touch the {thing} .","they went out . i am the boss now .","back soon . i will guard the desk .","gone to find {meal} . back after that .","nobody here . only me and a {pal} ."],
 come=["come in ! we have {meal} .","hello you ! come say hi .","we are free . ask us anything .","come in . tell me about your day .","the door is open and so are we ."],
)
# ---- you ask it to write one of these
WRITE = dict(
 fortune=["a {adj} {pal} will bring you good news .","soon you will find what you lost . it is in the {place} .","say yes to the next {food} .","a small step today is a big door tomorrow .","someone is glad that you are here .","your next idea is a {adj} one . write it down .",
  "you will win a small war with a {tool} .","good luck is coming . it is slow but it has your name .","trust the {pal} . do not trust the {pal2} ."],
 excuse=["sorry i am late . a {pal} was in my chair .","i can not come . my {thing} is sad .","i did it but a {pal} ate it .","my {tool} is asleep and i do not want to wake it .","sorry . i was stuck behind a {adj} {pal} .","i would love to but i must water my {tool} .",
  "i am late because the {sky} was too loud .","it was done . then the {tool} looked at me ."],
 commit=["fix the {code} . do not ask how .","delete {num} lines and feel light .","make the {code} less {adj} .","small fix . big nap .","add a {code} for the {pal} .","move the {code} to where it was before .","try again . this time with {meal} .","fix the fix for the {code} .","remove the {code} . nobody liked it ."],
 icebreak=["what did you eat as a kid that you still love ?","if you were a {thing} what would you do all day ?","what made you laugh this week ?","who taught you the best thing you know ?","would you fight one big {pal} or {num} small ones ?","what is the best {food} of your life ?","what song do you know by heart ?","which small thing makes your day better ?"],
 duck=["okay . tell me what it should do . slowly .","what did you change last ?","did you read the error ? all of it ?","is it the {code} ? it is always the {code} .","what do you know for sure and what do you guess ?","when did it work the last time ?","make it smaller . does it still break ?","say it out loud . i am listening .","are you sure that it runs that line ?"],
 story=["once a {pal} found a {adj} {thing} . it was home .","a {pal} wanted the {sky} . it got a {food} and was happy .","once there was a {adj} {job} . nobody knew . the {pal} knew .","the {thing} dreamed of the {place} . one day it went . the end .","a {pal} and a {pal2} shared one {food} . it was enough .","once a {tool} woke up and said hello . we moved out ."],
 compliment=["you are the good part of this day .","you ask better questions than most people .","your brain is {adj} in the best way .","you make hard things look small .","the {thing} likes you most . i asked .","you are kinder than you think . i keep a list .","if you were a {food} you would be the last one on the plate ."],
 roast=["you have {num} open tabs and no plan .","your plan has more holes than my {food} .","you type like a {pal} in a hat .","i have seen a {thing} answer email faster .","your desk is a museum of cups .","you said five minutes . that was {num} hours ago .","your {code} works by luck and so do you ."],
 pep=["you can do this . start with the small part .","stand up . shake it off . go again .","you did hard things before . this is one more .","one step now . then the next one . i am here .","be brave for ten minutes . then rest .","go ! i will {move} for you the whole time ."],
)
