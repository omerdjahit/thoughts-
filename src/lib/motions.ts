/**
 * Debate motions: a clear, two-sided claim for each thought that can be debated 1v1, plus
 * a line on what each side argues. Only thoughts listed here are offered for debates
 * (Quick match, Practice, "Debate this 1v1"), so every debate has a real argument at its
 * heart, not an anecdote or a tip. Keyed by the seed thought's id, so the debate keeps
 * that thought's topic. Add more at the end; ids never change.
 */
export interface Motion {
  /** the claim being debated, short and arguable */
  motion: string;
  /** what the For side argues */
  for: string;
  /** what the Against side argues */
  against: string;
}

export const MOTIONS: Record<string, Motion> = {
  // Psychology
  t50: {
    motion: "Routine matters more than motivation",
    for: "Motivation comes and goes; habits carry you on the bad days.",
    against: "Without real motivation, routines go stale and get dropped.",
  },
  t64: {
    motion: "Chasing happiness makes people less happy",
    for: "Making happiness the goal turns every ordinary day into a failure.",
    against: "Choosing things that make you happy is how people build good lives.",
  },
  t866: {
    motion: "Introverts are misunderstood, not antisocial",
    for: "Needing to recharge after people is different from disliking them.",
    against: "Calling it introversion can excuse avoiding people who need you.",
  },
  t873: {
    motion: "Procrastination is about fear, not laziness",
    for: "We put off what we're afraid of doing badly, not what's hard.",
    against: "Sometimes it really is just choosing the easier, nicer thing.",
  },
  t1195: {
    motion: "Phones have made boredom a thing of the past, and that's a loss",
    for: "Boredom is where ideas and self-reflection come from, and we've filled it.",
    against: "Boredom was never useful; filling it with learning and contact is progress.",
  },
  // Life
  t893: {
    motion: "Everyone should travel on a tight budget before 30",
    for: "Travelling cheap teaches resilience and openness nothing else does.",
    against: "It's a privilege dressed up as a rite of passage; growth happens at home too.",
  },
  t903: {
    motion: "University teaches more about living with people than about your subject",
    for: "The degree fades; learning to share space and get along lasts.",
    against: "The subject knowledge is the point, and it's what employers pay for.",
  },
  t909: {
    motion: "Everyone's first job should be in hospitality or retail",
    for: "Serving the public teaches patience, empathy and how to treat staff.",
    against: "Forcing a path wastes time; plenty of jobs teach respect.",
  },
  t1229: {
    motion: "Life gets better as you get older",
    for: "You care less what strangers think and know who you are.",
    against: "Health, energy and options shrink; youth's freedoms don't come back.",
  },
  t1259: {
    motion: "Popular tourist spots should limit visitor numbers",
    for: "Overtourism is pricing out locals and wrecking the places people love.",
    against: "Caps make travel a luxury for the rich and hurt local businesses.",
  },
  // Relationships
  t182: {
    motion: "Love is a decision more than a feeling",
    for: "Feelings fade and return; commitment is choosing each other anyway.",
    against: "Without the feeling, staying is just duty, and that's not love.",
  },
  t210: {
    motion: "First dates should be walks, not dinners",
    for: "Walking is cheaper, more relaxed and easy to end if it isn't working.",
    against: "Sitting across a table is how you actually get to know someone.",
  },
  t835: {
    motion: "Weddings have become a performance for social media",
    for: "Venues, outfits and moments are now planned for the camera, not the couple.",
    against: "Sharing a happy day is just the modern version of the photo album.",
  },
  t916: {
    motion: "Group chats are enough to keep a friendship alive",
    for: "Daily small contact keeps people close even when life is busy.",
    against: "Without seeing each other, friendships thin into memes and silence.",
  },
  t1298: {
    motion: "We call too many normal behaviours red flags",
    for: "Labelling every flaw a red flag makes people impossible to date.",
    against: "Naming warning signs early helps people avoid harmful relationships.",
  },
  // Sport
  t233: {
    motion: "VAR has made football worse",
    for: "Waiting minutes to celebrate kills the emotion that makes football special.",
    against: "Getting big calls right matters more than a moment of spontaneity.",
  },
  t624: {
    motion: "The Premier League is the best league because of money, not football",
    for: "Its TV deals buy the world's players; the football follows the cash.",
    against: "Its competitiveness and culture make it great, not just its wealth.",
  },
  t682: {
    motion: "International football matters more than club football",
    for: "Playing for your country carries an emotion no club can match.",
    against: "Club football is higher quality and what fans live with every week.",
  },
  t952: {
    motion: "In F1, the car matters more than the driver",
    for: "Champions almost always drive the fastest car of their era.",
    against: "Great drivers win in machinery others can't, and make the difference.",
  },
  t1375: {
    motion: "Betting adverts should be banned from football",
    for: "Constant gambling ads normalise addiction for fans, including children.",
    against: "Adults can choose, and the money keeps many clubs afloat.",
  },
  // Music
  t302: {
    motion: "Our music taste shows who we want to be, not who we are",
    for: "We pick music to signal an identity we're aiming for.",
    against: "We like what genuinely moves us; taste is honest.",
  },
  t323: {
    motion: "An artist's best album is the one before they got famous",
    for: "Hungry, unpolished early work has an honesty fame takes away.",
    against: "More money, time and experience usually make better records.",
  },
  t333: {
    motion: "Music was better in the past",
    for: "Older music had more craft, and only the best of it survives anyway.",
    against: "That's nostalgia: there's more great music now than ever.",
  },
  t340: {
    motion: "Small gigs beat stadium shows",
    for: "Being close to the band in a small room is a real shared moment.",
    against: "Stadium shows bring a scale and spectacle a pub can't touch.",
  },
  t1390: {
    motion: "Dynamic pricing for gig tickets should be banned",
    for: "It squeezes real fans and turns tickets into a stock market.",
    against: "It reflects demand and takes money from touts, not artists.",
  },
  // Science
  t362: {
    motion: "Curing disease should come before enhancing humans",
    for: "Ending suffering is more urgent and fairer than upgrading the healthy.",
    against: "Enhancement research drives cures, and the line between them blurs.",
  },
  t384: {
    motion: "Every product should show its carbon cost on the label",
    for: "People can't choose well without knowing the impact.",
    against: "Labels are complex, easily gamed, and shift blame onto shoppers.",
  },
  t992: {
    motion: "Gene editing should be allowed to prevent disease but not to choose traits",
    for: "Preventing illness is medicine; designing children is a slippery slope.",
    against: "The line is arbitrary, and banning choice just moves it abroad.",
  },
  t1002: {
    motion: "Fewer cars matters more than electric cars",
    for: "EVs still need roads, parking and batteries; less driving fixes more.",
    against: "Most people need cars; making them clean is the realistic fix.",
  },
  t1450: {
    motion: "Street lights in quiet areas should go off after midnight",
    for: "It saves money and energy, and gives people back the night sky.",
    against: "Dark streets feel unsafe and may increase crime and accidents.",
  },
  // Technology
  t417: {
    motion: "AI art trained on artists' work without permission is theft",
    for: "It copies artists' styles to compete with them, without paying them.",
    against: "Learning from existing art is how every artist has ever worked.",
  },
  t744: {
    motion: "Talking to a chatbot about your problems is better than talking to no one",
    for: "It's always there, never judges, and can help people open up.",
    against: "It can replace the human connection people actually need.",
  },
  t755: {
    motion: "Smartphones stopped meaningfully improving years ago",
    for: "Since about 2016, the changes are mostly better cameras.",
    against: "Speed, battery, screens and on-device AI have kept moving forward.",
  },
  t1517: {
    motion: "Phone makers deliberately design phones to slow down",
    for: "Updates, sealed batteries and short support push people to upgrade.",
    against: "Phones slow because apps grow heavier, not because of a plan.",
  },
  t1524: {
    motion: "AI tutors are better than human teachers for learning",
    for: "They're patient, always available and adapt to every question.",
    against: "Teachers motivate, notice struggles and teach things AI can't.",
  },
  // Food
  t478: {
    motion: "Eating together matters more than what you eat",
    for: "Shared meals build family and friendship; a perfect diet alone doesn't.",
    against: "Nutrition shapes long-term health far more than company does.",
  },
  t762: {
    motion: "Pineapple belongs on pizza",
    for: "Sweet and salty is a classic pairing; taste beats tradition.",
    against: "Fruit makes it soggy and clashes with what pizza is meant to be.",
  },
  t1038: {
    motion: "Coffee shops should be allowed to limit laptop working",
    for: "Laptop workers take tables for hours and buy one coffee.",
    against: "Remote workers are loyal customers who keep cafés busy all day.",
  },
  t1051: {
    motion: "Service charge should be built into menu prices",
    for: "Clear prices end awkward tipping guilt and pay staff properly.",
    against: "Tipping rewards good service and lets diners choose.",
  },
  // Culture
  t520: {
    motion: "Good art should make you uncomfortable",
    for: "Art that challenges you changes how you think.",
    against: "Comfort, beauty and joy are just as valid purposes for art.",
  },
  t802: {
    motion: "Reading fiction makes you a kinder person",
    for: "Living inside other people's heads builds empathy.",
    against: "Plenty of readers are unkind; reading doesn't change character.",
  },
  t1068: {
    motion: "Releasing whole TV series at once was a mistake",
    for: "Binge drops killed the weekly buzz and shared conversation about shows.",
    against: "Viewers want to watch at their own pace, and binge drops let them.",
  },
  t1626: {
    motion: "Cinemas should remove people who talk during films",
    for: "One talker ruins a film for a whole room who paid to watch.",
    against: "It's heavy-handed; a quiet word is enough, and cinemas need customers.",
  },
  // Philosophy
  t559: {
    motion: "Prisons should focus on rehabilitation, not punishment",
    for: "Rehabilitation cuts reoffending, which makes everyone safer.",
    against: "Justice for victims means serious crimes deserve real punishment.",
  },
  t805: {
    motion: "Stoicism is the most useful philosophy for modern life",
    for: "Focusing on what you control is a practical cure for modern anxiety.",
    against: "It can teach people to accept things they should change.",
  },
  t1107: {
    motion: "If we live in a simulation, it changes nothing about how we should live",
    for: "Pain and love feel just as real, so ethics stay the same.",
    against: "If nothing is fundamentally real, our duties to each other change.",
  },
  t1667: {
    motion: "It's inconsistent to love some animals and eat others",
    for: "Which animals we eat is cultural habit, not a moral reason.",
    against: "Different relationships with different animals are a fair distinction.",
  },
  // Money & Work
  t585: {
    motion: "Working from home has been good for workers",
    for: "No commute, more flexibility and better balance for most people.",
    against: "Isolation, blurred boundaries and fewer chances to learn on the job.",
  },
  t815: {
    motion: "Crypto is mostly gambling",
    for: "Most trading is speculation on prices with no real use behind it.",
    against: "It's a real technology for payments and ownership, still maturing.",
  },
  t1113: {
    motion: "Renting isn't throwing money away",
    for: "Rent buys flexibility and a home without maintenance or debt.",
    against: "Owners build wealth while renters pay someone else's mortgage.",
  },
  t1127: {
    motion: "A four-day week would make people more productive",
    for: "Rested people get as much done in four days, as trials suggest.",
    against: "Many jobs can't shrink, and the pressure just gets squeezed in.",
  },
  t1728: {
    motion: "Every job advert should show the salary",
    for: "It saves time, narrows pay gaps and builds trust.",
    against: "Pay depends on the candidate, and fixed ranges limit negotiation.",
  },
  // Movies & Film
  t1778: {
    motion: "Practical effects beat CGI",
    for: "Real sets and models have weight, and they still look right decades later.",
    against: "Good CGI is invisible; we only notice the bad shots and blame all of it.",
  },
  t1821: {
    motion: "Christopher Nolan mixes his films too loud to follow",
    for: "If the audience can't hear the dialogue, the plot is lost, whatever the intent.",
    against: "The sound is meant to be felt; overwhelming you is part of the experience.",
  },
  t1829: {
    motion: "Audiences will still show up for serious films at the cinema",
    for: "Oppenheimer proved a grown-up film can be an event if it's made like one.",
    against: "That was a one-off from a star director; most serious films now flop in cinemas.",
  },
  t1848: {
    motion: "Directors should retire after ten films",
    for: "Stopping at your peak protects your legacy from tired late films.",
    against: "Many masterpieces came late in long careers; a cap would have lost them.",
  },
  t1902: {
    motion: "Streaming has been bad for film",
    for: "More films are made, but they vanish in a weekend and nobody remembers them.",
    against: "Streaming funds risky films no studio would back and reaches far more people.",
  },
  t1918: {
    motion: "Films are better with subtitles on, even in your own language",
    for: "Modern sound mixing buries dialogue, and subtitles mean you never miss a line.",
    against: "You end up reading the film instead of watching the pictures.",
  },
  t1940: {
    motion: "Long films at the cinema should have an interval",
    for: "Three-hour films without a break are unfair on anyone who needs a toilet.",
    against: "A break shatters the tension a director spent two hours building.",
  },
  t1947: {
    motion: "The Oscars rarely reward the best film of the year",
    for: "Look back a decade and many Best Picture winners are films nobody rewatches.",
    against: "Best is subjective, and voters often do pick films that last.",
  },
  t1996: {
    motion: "AI will only replace forgettable films, not great ones",
    for: "Great films come from human taste and nerve; AI can only churn out the filler.",
    against: "It won't stop at filler, and the filler is where crews learn and earn a living.",
  },
};

export const motionFor = (thoughtId: string): Motion | undefined => MOTIONS[thoughtId];
export const hasMotion = (thoughtId: string) => thoughtId in MOTIONS;
