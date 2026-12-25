chapter('Why we test', String.raw`
# What testing is | An app can look finished and still not work. Testing is how you find out before your customers do.

## A small shop
Mia wants to buy a gift. She opens the shop, fills her cart and presses Order. The page sends the order to the server, and the server saves it.
For Mia this is one click. Behind it, three parts must work together.
@ mia=mia 1.4,2.7 Mia; page=page(cart) 3.6,3.8 Cart page; server=server 5.9,2.7 Server; db=db 8.2,3.8 Saved orders; mia>page go; page>server go; server>db go
! Feature: something a user can do with an app, such as "place an order".

## It works on my computer
Noor built the shop. Noor tried it once, with one product, and it worked. So the shop went online.
That was a check, but a small one: one person, one product, one way.
@ -*; noor=noor 2,3.2 Noor, developer; page=page(ok) 4.6,4.4 One try; shop=shop 7.6,3.1 Online shop; noor>page ok; page>shop dash; page !ok

## The surprise
Mia orders two gifts, not one. The page says "Thank you", but the server saved only the first gift.
Nothing crashed. No red message appeared. This difference between what should happen and what does happen is a bug.
@ -*; mia=mia 1.4,2.7 Mia; page=page(ok) 3.6,3.8 Thank you!; server=server 5.9,2.7 Server; db=db 8.2,3.8 1 gift of 2; bug=bug 6.9,4.9; mia>page go 2 gifts; page>server go; server>db bad 1 gift; db !bad
! Bug: a difference between what the app should do and what it does.

## Testing asks on purpose
To test is to use the app with a question in mind: "If I order two gifts, are two gifts saved?"
You choose what to try, you know the right answer before you start, and you compare.
@ -*; tess=tess 1.4,2.7 Tess, tester; page=page(cart) 3.6,3.8 Orders 2 gifts; server=server 5.9,2.7 Server; b=board(*Should be saved,*Is saved|2 gifts,-1 gift) 7.6,4.9 ; tess>page go; page>server go; server>b look; # Bugs found=1!
! Test: a question about the app with a known right answer.

## Check yourself
? Which of these is a real test?
- Opening the app to see if it starts -> That is a start, but there is no question with a clear answer behind it. Most bugs would stay hidden.
* Ordering two gifts and checking that two gifts were saved -> Yes. You knew the right answer first, did something, and compared.
- Reading the code and finding that it looks good -> Reading is useful, but nothing was run. You know what the code says, not what it does.

# Early bugs are cheap | The same bug costs more work the later you find it. See how one small mistake travels.

## The idea stage
The team writes a rule: "Free shipping for big orders." Tess asks: "What is a big order?"
One question, one minute, and the bug never gets built.
@ tess=tess 2.2,2.8 Tess asks; doc=doc(2) 4.6,4 The idea; boss=boss 7,2.8 Shop owner; tess>doc look; boss>doc go; doc !ask; # Found in=The idea, Work to fix=A minute+

## While you write the code
Nobody asked. Noor guesses $100, and a quick test shows that it is not what the owner meant.
Noor still has the file open, so the fix is one line.
@ -*; noor=noor 2.4,3 Noor; code=code(3) 5,4.3 The new code; test=robot 7.6,3 Quick test; noor>code go; test>code bad; code !bad; # Found in=The code, Work to fix=Minutes+

## After the release
Now customers find it. They write emails, somebody answers them, and money must be paid back.
Noor has forgotten this code and must read it again. The fix is still one line, but the work around it is much larger.
@ -*; crowd=crowd(7) 2,3 Customers; shop=shop 5,2.4 Online shop; mail=mail 5,5 Complaints; noor=noor 8,3.8 Noor; crowd>shop bad; crowd>mail mail; mail>noor mail; shop>noor bad; # Found in=The live shop, Work to fix=Days!

## Test at every stage
So testing is not one step at the end. Ask questions about the idea, test while you build, and test again before and after release.
You will hear "shift left" for this: move testing earlier on the timeline.
@ -*; doc=doc(4) 1.4,2.8 Idea; code=code 3.7,3.9 Code; gate=gate(open) 6,2.8 Before release; shop=shop 8.3,4 Live shop; doc>code ok; code>gate ok; gate>shop ok
! Shift left: start testing earlier, when a bug is still small.

## Check yourself
? When is the cheapest moment to find that a rule is unclear?
- When the first customer complains -> By then the wrong rule is built, released and used. That is the most expensive moment.
- When all the code is finished -> Better than after the release, but code based on a wrong rule must be changed.
* Before the code is written -> Right. Changing a sentence is easier than changing code, data and customers' orders.

# What is correct? | You cannot test without a right answer. The code cannot give you that answer, because the code may be wrong.

## Two honest answers
An order costs exactly $50. The shop asks $5 for shipping. Is that a bug?
You cannot know yet. It depends on what the shop promised.
@ mia=mia 1.8,3 Mia; page=page(cart) 4.2,4.2 Pays $5; b=board(*Order,*Shipping|$50.00,?$5 or free?) 7.4,3.4 ; mia>page go; page>b look; b !ask

## Do not ask the code
The code says "more than 50". If you take that as the truth, every test passes and the bug stays.
A test that only repeats what the code does can never say that the code is wrong.
@ -*; code=code(3) 2.2,3 The code; robot=robot 5,4.4 Test copies the code; page=page(cart) 7.8,3 Pays $5; code>robot go; robot>page ok; robot !ask

## Ask the person who decides
The shop owner says: "$50 or more is free." Now there is a right answer, and it did not come from the code.
Write it down. Next month nobody will remember.
@ -*; boss=boss 2,2.8 Shop owner; tess=tess 5,4.5 Tess; doc=doc(3) 8,2.9 Written rule; boss>tess ok $50 or more; tess>doc ok
! Requirement: a written rule for what the app must do.

## The use case
A use case is one thing a user wants to do, with the result that is right. It has three parts: the start, the action and the expected result.
With this sentence, anybody can test it, and everybody gets the same answer.
@ -*; tess=tess 1.5,3.5 Tess; b=board(*Start,A cart of exactly $50|*Action,Open the checkout|*Expected,+Shipping is free|*Actual,-Shipping is $5) 5.9,4.3 One use case; tess>b go; b !bad
! Use case: one goal of a user, with the steps and the right result.
! Expected result: what must happen, written down before you test.

## Check yourself
? You test a form that somebody else built. Where do you get the expected result?
* From the written rule, or from the person who decides -> Right. The answer must come from outside the code.
- From the code of the form -> Then the test repeats every mistake in the code and still passes.
- From the first result that you see -> That tells you what the form does today, not if it is right.

# What tests cannot prove | You can never test everything. A good tester chooses well.

## Too many possibilities
A form has 10 yes-or-no options. That gives 1,024 combinations. With 20 options, there are more than a million.
Add every name, amount and browser, and the list never ends.
@ page=page(form) 2.2,3 One small form; b=board(*Options,*Combinations|1,2|5,32|10,1 024|20,-1 048 576) 6.4,4.4 ; page>b go

## Green means: these cases passed
Five tests passed. That is good news about five things. It says nothing about a sixth.
Tests can show that a bug is there. They cannot show that no bug is left.
@ -*; robot=robot 1.8,3 Five tests; t=tiles(A+|B+|C+|D+|E+|F?) 5.6,3.8 What was tested; bug=bug 8.4,5; robot>t ok; # Passed=5+, Never tried=1!

## Choose by risk
So where do you look first? Ask two questions. How likely is it to break? How bad is it if it does?
Paying is used all the time and touches money. The colour of the footer does not.
@ -*; tess=tess 1.3,4 Tess; b=board(*Part,*Likely?,*How bad?,*Test|Paying,Often changed,Money lost,+First|Search,Often changed,Annoying,?Next|Footer,Never changed,Nobody cares,Last) 5.8,4 ; tess>b look
! Risk: how likely a problem is, together with how much damage it does.

## Try it: where would you start?
Move the sliders for a feature that you know. Likely to break and bad when it breaks means: test it first, and test it well.
% risk

## Check yourself
? All your tests pass. What can you honestly say?
- "There are no bugs in this app." -> Nobody can say that. You only know about the cases that you tried.
* "The cases that we tested work." -> Right. That is why it matters which cases you choose.
- "We can stop testing now." -> Until the next change. A new change can break a case that passed today.
`, { colour: 'sun', about: 'What a bug is, and what "correct" means.', picture: ['tess'] });

chapter('Designing good tests', String.raw`
# Happy and unhappy paths | Most people test the way that works. Users also take all the other ways.

## The happy path
Mia types a good address, has money on her card, and the internet works. Everything goes well.
Test this path first. If it is broken, nothing else matters.
@ mia=mia 1.4,2.7 Mia; page=page(form) 3.6,3.8 Checkout; pay=pay 5.9,2.7 Payment; ok=page(ok) 8.2,3.8 Order placed; mia>page ok; page>pay ok; pay>ok ok
! Happy path: the way through a feature when nothing goes wrong.

## Then something goes wrong
The card is refused. What should Mia see now? A clear message, with her cart still full, so that she can try another card.
@ pay !bad; -pay>ok; -ok; err=page(err) 8.2,3.8 Card refused; pay>err bad; page !

## Many small side roads
The card is one side road. There are more: an empty cart, a wrong postcode, a product that is sold out, a lost connection, a customer who presses Back.
Code for these cases is often written last and tried least. That is where bugs collect.
@ -*; mia=mia 1.3,3.2 Mia; page=page(cart) 3.7,4.3 Checkout; b=board(*Side road,*Tested?|Empty cart,?Not yet|Wrong postcode,?Not yet|Sold out,?Not yet|No connection,?Not yet) 7.3,4.4 ; mia>page go; page>b look
! Negative test: a test that does something wrong on purpose, to see that the app handles it well.

## A question that finds them
For each step, ask: "What if this does not happen?" The cart: what if it is empty? The payment: what if it is refused?
Write each answer as a use case with an expected result.
@ -*; tess=tess 1.3,3.2 What if...?; doc=doc(4) 3.7,4.3 New use cases; b=board(*What if...,*Expected|Cart is empty,+No order button|Card is refused,+Cart stays full|Item is sold out,+Say it before paying) 7.2,3.6 ; tess>doc go; doc>b ok

## Check yourself
? You tested that a customer can sign in with the right password. What is the best next test?
- Sign in again with another right password -> It is the same path again. You learn almost nothing new.
* Sign in with a wrong password -> Right. The person must stay out and see a helpful message. That is a different path in the code.
- Check the colour of the button -> This can wait. Letting the wrong person in is much worse.

# Groups of values | You cannot test every number. Find the groups that behave the same way and take one from each.

## Every age from 0 to 120
A museum sells tickets online. Children under 12 are free, everybody else under 65 pays $10, and people of 65 or older pay $6.
Must you test all 121 ages?
@ crowd=crowd(8) 2.2,3.4 All ages; page=page(form) 5,4.6 Your age?; b=board(*Age,*Ticket|0 to 11,Free|12 to 64,$10|65 and older,$6) 7.8,3.2 The rule; crowd>page go; page>b go

## The same road
Ages 20, 31 and 47 all take the same road through the code. If 31 works, 47 almost surely works too.
Testers call this a group, or an equivalence class.
@ -*; a=max 1.4,2.1 20; b=mia 1.4,3.9 31; c=boss 1.4,5.7 47; code=code 4.6,3.9 Same rule; t=tiles($10+|$10+|$10+) 7.8,3.9 Same answer; a>code go; b>code go; c>code go; code>t ok
! Equivalence class: values that the app should treat in the same way.

## One from each group
Take one value from each group: 6, 31 and 70. Three tests now cover the three prices.
@ -*; tess=tess 1.3,3 Tess; t=tiles(6|31|70) 4,4.4 One of each; b=board(*Age,*Expected,*Actual|6,Free,+Free|31,$10,+$10|70,$6,-$10) 7.6,3.5 ; tess>t go; t>b go; # Tests=3, Bugs found=1!

## Do not forget the wrong groups
There are also values that should be refused: −3, 200, "ten" and an empty field. Each is a group too, because each can go wrong in its own way.
@ -*; page=page(form) 2.2,3 Your age?; b=board(*Wrong value,*Expected|−3,+Refused|200,+Refused|ten,+Refused|Empty,+Asks for your age) 6.6,4.3 ; page>b go

## Check yourself
? A password must have 8 to 64 characters. Which set covers every group with the fewest tests?
- 10, 20, 30, 40 and 50 characters -> Five tests, but one group. Too short and too long were never tried.
* 5, 20 and 70 characters -> Right: too short, good, and too long.
- 8 characters -> That is only one group. You do not know if short passwords are refused.

# Bugs live at the limits | Groups meet at a limit. This is where "more than" and "at least" get mixed up.

## The rule has an edge
Free shipping from $50. An order of $20 clearly pays. An order of $90 clearly does not. Almost any code gets these two right.
@ t=tiles($20-|$50?|$90+) 4.9,3.6 Is shipping free?; mia=mia 1.4,4.6 Mia; shop=shop 8.3,3 Free from $50; mia>t go; t>shop go

## One wrong sign
The rule needs "50 or more". In the code there is "more than 50". The two look almost the same, and they differ for one single amount: exactly $50.
@ -*; code=code(3) 2.2,3.1 The shop's code; b=board(*Order,*50 or more,*More than 50|$49,Pays,Pays|$50,+Free,-Pays|$51,Free,Free) 6.5,4.3 ; code>b look; code !bad

## Below, exactly at, above
Around each limit, test three values: just below, exactly at, and just above. For money, use the smallest step, one cent.
@ -*; tess=tess 1.3,3.2 Tess; t=tiles($49.99|$50.00|$50.01) 4.9,4.3 Three small tests; robot=robot 8.4,3 Runs them; tess>t go; robot>t go
! Boundary value: a value just below, exactly at, or just above a limit.

## Try it: find the bug
This shop has the bug. Move the order amount and find the only place where it shows.
% boundary

## Limits are everywhere
Look for words like "from", "until", "at most", "older than" and "maximum". They hide in amounts, text lengths, dates, file sizes and page numbers.
@ -*; b=board(*Rule,*Test these|Name: at most 50 letters,49 50 51|At least 18 years old,Day before and birthday|Max. 5 in a cart,4 5 6|Offer ends on 31 May,31 May and 1 June) 5.2,4.4 Limits in a normal app

## Check yourself
? A room can be booked for at most 8 people. Which numbers do you test first?
* 7, 8 and 9 -> Right. If the code says "less than 8" by mistake, the test with 8 finds it.
- 1, 4 and 20 -> All far from the limit. A room that refuses 8 people would still pass.
- Only 9 -> 9 shows that too many are refused. It does not show that 8 are allowed.

# Rules that mix | Two rules can each work alone and fail together. A small table shows every mix.

## Two simple rules
Shipping is free from $50. Members always get free shipping. Each rule is easy, and each one was tested.
@ a=doc(4) 2,3 Free from $50; b=doc(4) 4.5,4.2 Free for members; page=page(cart) 7.4,3 Checkout; a>page ok; b>page ok; a !ok; b !ok

## A third rule joins
Then a new rule comes: orders to another country always pay. Now a member orders from abroad. Two rules give two different answers.
@ c=doc(4) 6,5.1 Abroad always pays; c>page bad; page !ask; a !; b !

## Write a decision table
Put each condition in a column and write a line for each mix. Three yes-or-no conditions give 8 lines.
For every line, decide on the right answer. A line that you cannot answer is a question for the owner.
@ -*; t=board(*Member,*From $50,*Abroad,*Shipping|no,no,no,Pays|yes,no,no,Free|no,yes,no,Free|yes,yes,no,Free|yes or no,yes or no,yes,?Always pays?) 5.4,4.6 
! Decision table: a table with every mix of conditions and the right answer for each.

## Try it: visit all 8 mixes
Change the switches and try to visit every mix. One of them gives a wrong price.
% decision

## Check yourself
? A discount depends on 4 yes-or-no conditions. How many lines has the full table?
- 4 -> That tests each condition once, but not what happens when they meet.
- 8 -> That is the number for 3 conditions. Each new condition doubles it.
* 16 -> Right: 2 × 2 × 2 × 2. If that is too many, start with the mixes that cost the most when they are wrong.

# Things that change state | An order is new, then paid, then sent. Some steps must never happen in the wrong order.

## The life of an order
An order moves through states. New, paid, sent, delivered. Each arrow is something that a person or the app does.
@ a=parcel 1.5,2.7 New; b=parcel 3.8,3.8 Paid; c=parcel 6.1,2.7 Sent; d=parcel 8.4,3.8 Delivered; a>b ok pay; b>c ok send; c>d ok deliver
! State: the situation something is in right now, such as "paid" or "sent".

## The allowed side road
A customer may cancel an order before it is sent. So there is an arrow from "new" and one from "paid" to "cancelled".
@ x=parcel 2.2,5.3 Cancelled; a>x go cancel; b>x go

## The arrow that must not exist
What if somebody cancels after the parcel was sent? The page may hide the button. But an old browser tab still shows it, and the server may still say yes.
@ x !ask; c>x stop; mia=mia 6,5.6 Mia, old tab; c !bad

## Test both kinds of arrows
Test each allowed arrow once. Then try the ones that are not allowed: cancel a sent order, pay twice, send an order that nobody paid.
@ -*; tess=tess 1.2,3.3 Tess; b=board(*From,*Try to,*Expected|New,Pay,+Works|Paid,Cancel,+Works|Sent,Cancel,+Refused|Paid,Pay again,+Refused|New,Send,+Refused) 5.9,4.6 ; tess>b go

## Check yourself
? An order was sent. The page hides the Cancel button. Is that enough?
- Yes, nobody can press a hidden button -> An old tab, or a request sent directly to the server, does not need the button.
* No, the server must refuse it too -> Right. The page is a help for the user. The rule must be kept on the server.
- Yes, if the button is also grey in old tabs -> An old tab does not know that anything changed.
`, { colour: 'sky', about: 'Which values to try, and which to skip.', picture: ['doc', '3'] });

chapter('Looking outside and inside', String.raw`
# Black box, white box | You can test like a customer, or like a mechanic. Each one sees what the other misses.

## Like a customer
A black-box test uses the app from the outside. It clicks, types and reads the page. It does not know the code.
It answers: can a person really do this?
@ mia=mia 1.8,3 Outside; page=page(cart) 4.3,4.2 What you see; box=cube(ink0) 7,2.9 The app; mia>page go; page>box go
! Black-box test: a test that only uses the app from the outside, like a user.

## Like a mechanic
A white-box test opens the app. It knows the parts and checks the paths inside, one by one.
It answers: does each part do its job?
@ -*; noor=noor 1.5,3 Inside; code=code 3.9,4.2 Shipping rule; code2=code 6.2,3 Discount rule; code3=code 8.5,4.2 Stock rule; noor>code look; code>code2 go; code2>code3 go
! White-box test: a test that knows the code and checks the paths inside.

## What each one misses
From outside, the shop looks fine. A discount path that nobody pressed is broken.
From inside, every part is fine. But the button on the page is connected to the wrong part.
@ -*; page=page(ok) 2.3,2.7 Looks fine; code=code(4) 4.6,3.9 Broken path; page2=page(cart) 6.4,2.4 Wrong button; code2=code 8.5,3.5 All parts fine; page>code dash; page2>code2 stop; code !bad; page2 !bad

## Use both
Start from outside: does the feature work for the user? When it does not, go inside to find the part that fails.
@ -*; tess=tess 1.4,2.9 Tess; page=page(err) 3.7,4 1. Something is wrong; code=code(3) 6.2,2.8 2. Here is why; ok=page(ok) 8.5,4 3. Fixed; tess>page look; page>code look; code>ok ok

## Check yourself
? You want to be sure that customers can really finish an order. What do you use first?
- A white-box test of the price function -> Useful, but the button or the saving can still be broken.
* A black-box test that places an order on the page -> Right. It walks the same way as the customer.
- Both are the same -> They look at different things. One sees the result, the other sees the path.

# Code coverage | Coverage shows which lines your tests ran. It does not show that the lines are right.

## Lines that ran
Run your tests and mark each line of code that was used. The marked part is your coverage.
Here one test ran, with an order of $60.
@ b=board(*Line,*Ran?|if total is 50 or more,+Yes|   shipping is 0,+Yes|else if member,No|   shipping is 0,No|else shipping is 5,No) 5.6,4.5 One test: $60; robot=robot 1.4,3.2 Test; robot>b go; # Coverage=2 of 5!
! Code coverage: the part of the code that your tests run.

## Dark corners
The lines without a mark were never run. A mistake there cannot be found by these tests, not even a crash.
That is the real use of coverage: it shows where you have not looked.
@ -*; code=code 2.2,3 Tested; code2=code(4) 5,4.4 Never run; bug=bug 7.6,3.2; code !ok; code2 !ask; bug>code2 bug

## Try it: light up every line
Choose tests and watch the coverage grow. Which tests do you need to reach every line?
% coverage

## 100% is not "correct"
A test can run a line and never look at the result. Or the line itself is wrong, and the test expects the wrong answer.
Use coverage to find gaps, not as a grade.
@ -*; robot=robot 1.6,3 Does not look; b=board(*Order,*Expected,*Actual,*Line ran?|$50,Free,-Pays $5,+Yes) 5.8,4 ; robot>b go; # Coverage=100%+, Correct=No!

## Check yourself
? Your coverage is 90%. What does that tell you?
- 90% of the features work -> Coverage counts lines that ran, not results that were right.
* 10% of the lines were never run by a test -> Right. Look at those lines and ask if they matter.
- There are few bugs left -> The tests may check very little, or expect the wrong thing.

# Exploring | A script finds the problems that you thought of. A curious person finds the others.

## The script
Tests that you write down are great: they do the same thing each time, and a robot can run them. But they only look where you told them to look.
@ robot=robot 1.6,2.8 Same path each time; page=page(shop) 4,4 Products; p2=page(cart) 6.3,2.8 Cart; p3=page(ok) 8.6,4 Done; robot>page ok; page>p2 ok; p2>p3 ok

## Leave the path
Tess uses the shop with open eyes. She presses Back in the middle of the payment. She opens two tabs. She pastes a very long name with an emoji.
Each result gives an idea for the next try.
@ -*; tess=tess 1.6,3.2 Tess; page=page(cart) 4,4.4 Two tabs; p2=page(cart) 6,2.6 Back button; p3=page(err) 8.4,3.8 A surprise; tess>page look; page>p2 look; p2>p3 bug; p3 !bad
! Exploratory testing: testing without a fixed script, where each result gives you the next idea.

## Explore with a goal
Exploring is not random clicking. Choose one goal, for example "Can I get a wrong total?", and set a time, maybe 45 minutes.
Take notes, so that you can repeat what you found.
@ -*; tess=tess 1.4,3 Tess; clock=clock(9) 3.6,4.2 45 minutes; b=board(*Goal,Can I get a wrong total?|*Tried,2 tabs - 99 items - Back|*Found,-Total is old in tab 2) 7,3.5 Notes; tess>clock go; clock>b go

## Turn it into a test
When you find something, write a use case for it. The robot can check it from now on, and you are free to explore again.
@ -*; tess=tess 1.6,2.8 Found it; doc=doc(3) 4,4 New use case; robot=robot 6.4,2.8 Checks it forever; p=page(ok) 8.6,4 Works; tess>doc go; doc>robot go; robot>p ok

## Check yourself
? What is exploratory testing good at?
- Repeating the same check after every change -> A robot is better at that. It is fast and never gets bored.
* Finding problems that nobody thought of -> Right. A person notices what looks strange, and follows it.
- Proving that there are no more bugs -> No kind of testing can prove that.
`, { colour: 'lilac', about: 'Test like a customer and like a mechanic.', picture: ['page', 'shop'] });
