chapter('Small tests, big tests', String.raw`
# Unit tests | Take one small part out of the app and test it alone. Fast, exact and cheap.

## One small part
The shop has a small function: it gets a total and gives back the price of shipping. Nothing else. No page, no server.
@ a=tiles($60) 2,3 In; cube=cube 5,4.5 Shipping price; b=tiles($0) 8,3 Out; a>cube go; cube>b go
! Unit: the smallest part that you can test alone, often one function.

## Test it alone
The test gives it a value and compares the answer. This takes a few thousandths of a second, so you can test many values.
@ -*; robot=robot 1.5,3 Unit test; cube=cube 4,4.3 Shipping price; b=board(*In,*Expected,*Out|$49.99,$5,+$5|$50.00,$0,-$5|$50.01,$0,+$0) 7.4,3.4 ; robot>cube go; cube>b go; cube !bad

## It points at the problem
When a unit test fails, you know where to look, because only one part was used. That is its great strength.
@ -*; c1=cube(mint) 2,2.8 Discount; c2=cube(coral) 4.3,4 Shipping; c3=cube(mint) 6.6,2.8 Tax; c4=cube(mint) 8.6,4 Stock; c1 !ok; c2 !bad; c3 !ok; c4 !ok

## What it cannot see
All the parts are perfect, and still the shop does not work: nobody connected them. For that, you need a bigger test.
@ -*; c1=cube(mint) 2,2.8 Cart; c2=cube(mint) 5,4.3 Shipping; c3=cube(mint) 8,2.8 Payment; c1 !ok; c2 !ok; c3 !ok; c1>c2 stop; c2>c3 stop

## Check yourself
? What is the best thing to test with unit tests?
* A function that calculates a discount -> Right. Clear input, clear output, and many cases to try.
- That a customer can sign in and order -> That needs a page, a server and a database together.
- That the button is easy to find -> A person must judge that.

# Integration tests | Two good parts can still not fit together. Integration tests check the place where they meet.

## The meeting point
The server and the database are two parts. Between them is an agreement: the names of the fields, the types, the order.
@ s=server 2.4,3 Server; j=joint 5.2,4.4 The agreement; d=db 8,3 Database; s>j go; j>d go

## A small misunderstanding
The server sends "postcode". The database expects "zip". Each part passes its own tests, and the postcode is lost.
@ j=joint(bad); s>j go postcode; -j>d; j>d stop; j !bad; s !ok; d !ok

## Test the pair
An integration test uses the real server code and a real test database. It saves an address and reads it back.
It is slower than a unit test, but it sees what happens between the parts.
@ -*; r=robot 1.4,2.8 Test; s=server 3.7,3.9 Server; d=db 6,2.8 Test database; b=board(*Field,*Sent,*Read back|City,Rome,+Rome|Postcode,00184,-empty) 7.7,4.9 ; r>s go; s>d go; d>b go
! Integration test: a test of two or more real parts together.

## Where to look
Look wherever something passes from one part to another: page to server, server to database, your app to a payment service.
@ -*; p=page(form) 1.5,2.8 Page; s=server 4.2,4.1 Server; d=db 7,2.7 Database; y=pay 7,5.2 Payment service; p>s look; s>d look; s>y look

## Check yourself
? All unit tests pass, but saved orders have no date. Which test would find this?
- One more unit test of the date function -> The function works. The date gets lost on the way to the database.
* A test that saves an order and reads it back -> Right. It checks the place where the server and the database meet.
- A test that opens the home page -> The home page does not show this order.

# End-to-end tests | One test that walks through the whole app, like a customer, from the first click to the last.

## The whole way
A robot opens a real browser, puts a product in the cart, types an address and places the order. All parts are used, all at once.
@ r=robot 1.2,2.6 Robot; p=page(shop) 3.3,3.7 Browser; s=server 5.7,2.6 Server; d=db 8.3,3.7 Database; r>p go; p>s go; s>d go
! End-to-end test: a test that uses the whole app, from the page to the database.

## The best news
When it passes, you know something important: a customer can order. No other test tells you this so clearly.
@ o=page(ok) 5.7,5.1 A customer can order; d>o ok; o !ok

## The price
It is slow, because everything must start. And when it fails, you do not know which part is guilty.
@ o=page(err) 5.7,5.1 Something failed; d>o bad; o !bad; p !ask; s !ask; d !ask; # Time=Seconds or minutes!, Guilty part=Unknown!

## Choose the important journeys
So write few of them, and choose the ones that hurt most when they break: sign up, sign in, buy, cancel.
@ -*; r=robot 1.4,3.2 Robot; b=board(*Journey,*End-to-end test?|Sign in,+Yes|Buy a product,+Yes|Cancel an order,+Yes|All 12 discount rules,No. Use unit tests) 6,4.3 ; r>b go

## Check yourself
? Your shop has 40 discount rules. How do you test them?
- 40 end-to-end tests -> This works, but it takes long, and each small change on the page can break all 40.
* Many unit tests, and one end-to-end test with a discount -> Right. The rules are tested fast, and one journey shows that they are connected.
- One end-to-end test is enough -> Then 39 rules are never tried.

# The test pyramid | Many small tests, some medium ones, a few big ones. A good shape keeps you fast.

## The base
At the bottom are the unit tests. They are quick and cheap, so you can have a lot of them.
@ p=pyramid(1) 5,4.2

## The middle and the top
Then come fewer integration tests, and at the top a few end-to-end tests for the journeys that matter most.
@ p=pyramid(3) 5,4.4; tess=tess 1.2,2.4 Tess
! Test pyramid: many small tests, fewer medium ones, and only a few big ones.

## Upside down
Many teams get the other shape: almost everything is tested by clicking through the app. It feels safe, but each run is slow, and people stop running the tests.
@ p=pyramid(ice) 5,4.4; clock=clock(11) 8.8,2.2 Very slow; # Shape=Upside down!

## Try it: build your own
Change the number of tests and see how long you wait after each change. The times per test are examples, but the difference in size is realistic.
% pyramid

## It is a guide, not a law
An app with few rules and many connections may need more tests in the middle. The question stays the same: what is the smallest test that can find this bug?
@ -*; t=tess 1.4,3 Tess asks; b=board(*Bug,*Smallest test|Wrong price at $50,Unit|City is not saved,Integration|Order button does nothing,End-to-end) 6,4 ; t>b go

## Check yourself
? Why not test everything with end-to-end tests?
- They cannot find bugs in rules -> They can. They are just a slow way to do it.
* They are slow, and a failure does not show which part is broken -> Right. So use them for the few journeys that matter most.
- They only work for big companies -> Any project can have a few. Even one is very useful.

# Fakes and mocks | You do not want to pay real money or send real emails in each test. Use a stand-in.

## The danger
The robot tests the checkout 50 times. Without care, that means 50 real payments and 50 real emails to a real person.
@ r=robot 1.4,2.8 Test; s=server 3.8,4 Your app; p=pay 6.4,2.7 Real payment; m=mail 7.6,4.9 Real email; r>s go; s>p bad; s>m mail; p !bad; m !bad

## A stand-in
Replace the outside service with a small fake. It takes the same request and gives the answer that you choose: "paid", in no time and for no money.
@ -*; r=robot 1.4,2.8 Test; s=server 3.8,4 Your app; f=cube(sun) 6.4,2.7 Fake payment; b=tiles(paid+) 8.5,3.8 ; r>s go; s>f go; f>b ok; s !ok
! Mock: a stand-in for a real part, with answers that you choose.

## Now you can test bad days
A fake can also say "card refused", or say nothing at all. With the real service, you would wait a long time for such a day.
@ b=tiles(refused-) 8.5,3.8 ; -f>b; f>b bad; p=page(err) 6.4,5 Clear message?; s>p go; s !; p !ask

## The trap
If you fake everything, you test only your fakes. Use the real parts of your own app, and fake only what is outside: payments, emails, SMS, maps.
And test sometimes with the test mode of the real service, because a fake never notices when the real one changes.
@ -*; b=board(*Part,*In your tests|Your code,+Real|Your database,+Real test database|Payment service,?Fake|Emails and SMS,?Fake) 5,4.1

## Check yourself
? Your test checks if an order is saved. What do you fake?
- The database, because it is slow -> Then you do not know if the order is really saved. That was the question.
* The payment service -> Right. It is outside your app and costs real money. The saving stays real.
- Nothing, real is always better -> Then each test run charges a card and sends an email.
`, { colour: 'mint', about: 'Unit, integration, end-to-end, and how many of each.', picture: ['pyramid', '3'] });

chapter('What to test in a web app', String.raw`
# Forms | People leave fields empty, paste strange text and press Enter too early. Your form must stay calm.

## What people type
You imagine "Mia, 12 Garden Street". Real people send an empty name, 300 letters, an emoji, spaces only, or a name like O'Brien.
@ c=crowd(6) 2,3 Real people; p=page(form) 4.7,4.4 Your form; b2=board(*They type|Nothing at all|Only spaces|O'Brien|300 letters) 7.9,4 ; c>p go; p>b2 go

## Say what is wrong
A good form refuses bad values, says which field is wrong and how to fix it, and keeps everything else that the person typed.
@ -*; m=mia 1.4,3 Mia; b=board(*Message,*Helpful?|Error 422,-No|Something is wrong,-No|The postcode needs 5 digits,+Yes) 5.9,4 ; m>b go
! Validation: checking that a value is allowed before you use it.

## Two doors
The check on the page is quick and friendly. But anybody can send a request without your page. So the server must check everything again.
@ -*; m=mia 1.3,2.3 Mia; p=page(form) 3.7,3.5 Page checks; t=thief 1.3,5 Skips the page; g=gate 6.1,4.6 Server checks too; d=db 8.6,3.4 Database; m>p go; p>g ok; t>g bad; g>d ok

## A list to start with
For each field, try these. Most form bugs are on this list.
@ -*; b=board(*Try,*Why|Leave it empty,Is it required?|Spaces before and after,Common after copy and paste|Longest text + 1,Limits|é ü 你 and an emoji,Not only English letters|0 and −1,Orders with a minus price) 5,4.5 For each field

## Check yourself
? The page does not allow a quantity below 1. Do you still need to test the server?
- No, the page already stops it -> Only for people who use your page. A request can be sent without it.
* Yes, with a direct request for −1 items -> Right. If the server accepts it, somebody may get money back for an order.
- Only if the form is important -> Any value that reaches your database matters.

# Is it really saved? | The page says "Saved". That is only a message. Look again.

## A friendly lie
Mia changes her address. The page says "Saved!". She closes the browser and is happy.
@ m=mia 1.6,2.8 Mia; p=page(ok) 4,4 Saved!; s=server 6.4,2.8 Server; d=db 8.7,4 Database; m>p go New city; p>s go; s>d stop

## Load it again
The easiest good test in the world: reload the page. Now the app must read the data from the database and cannot show what it only remembers.
@ -*; t=tess 1.6,2.8 Reload; p=page(form) 4,4 Old city; d=db 6.6,2.8 Database; t>p go; d>p bad; p !bad; d !bad

## Look in every place
One change can be shown in many places: the order, the email, the list for the shop owner. Check them all, because each one may read a different copy.
@ -*; d=db 2,3.5 New city; p=page(form) 5,2.2 Order page; m=mail 5.6,4.9 Email; a=page(admin) 8.3,3.6 Shop owner; d>p ok; d>m ok; d>a bad; a !bad; p !ok; m !ok

## Also check what must not change
Mia changed one address. Did other orders change too? Did her old order keep its price when the product became cheaper?
@ -*; b=board(*After Mia's change,*Expected,*Actual|Her open order,Rome,+Rome|Her old order,Paris,-Rome|Max's order,Oslo,+Oslo) 5.4,4 

## Check yourself
? After saving, what is the strongest simple check?
- The page shows a green message -> The message can appear even when nothing was saved.
- The button works -> A button can work and send only half of the data.
* Reload the page and read the values again -> Right. Now the values come from the place where they were saved.

# Empty, loading, broken | A page has more faces than the one with nice data. Users see all of them.

## Four faces
Each page that loads data can be in four states: loading, empty, full and failed. Many apps are built and tested with only one: full.
@ a=page(load) 1.6,2.7 Loading; b=page(blank) 3.9,3.8 Empty; c=page(list) 6.2,2.7 Full; d=page(err) 8.5,3.8 Failed; c !ok; a !ask; b !ask; d !ask

## Empty
A new customer has no orders. A white page looks broken. Better: "You have no orders yet", with a link to the shop.
@ -*; m=mia 1.7,3 New customer; a=page(blank) 4.4,4.3 Is it broken?; b=board(*You have no orders yet.|Go to the shop) 7.6,3.2 Much better; m>a go; a !bad; b !ok
! Empty state: what a page shows when there is no data yet.

## Loading
Your own computer is fast, so you never see this state. On a slow phone it lasts seconds. Does the page say that it is working? Can people press the button twice?
@ -*; m=max 1.7,3 Max on a train; p=phone(load) 4.3,4.3 Loading...; c=clock(4) 6.8,3.1 Slow network; m>p go; p !ask

## Broken
Turn off the network and press the button. The app should say what happened, keep what the person typed, and let them try again.
@ -*; m=max 1.4,2.8 Max; p=page(form) 3.7,4 Long message; c=cloud 6.2,2.7 No network; b=board(*Expected|+Says what happened|+Keeps the text|+Offers to try again) 7.7,5.1 ; m>p go; p>c stop

## Check yourself
? How can you test the loading state on a fast computer?
- Wait for a slow day -> You can wait a long time, and you cannot repeat it.
* Slow down the network in the browser's developer tools -> Right. Most browsers can pretend to be on a slow connection.
- It is not needed, computers are fast -> Yours may be. Many of your users are on phones.

# Who may do what | A sign-in page is only the first door. Behind it, each request needs its own check.

## Three kinds of people
A visitor may look. A customer may see their own orders. The shop owner may see all of them.
Write this as a table, and you have your tests.
@ a=max 1.2,2.1 Visitor; b=mia 1.2,3.9 Customer; c=boss 1.2,5.7 Owner; t=board(*Who,*Products,*Own orders,*All orders|Visitor,+Yes,-No,-No|Customer,+Yes,+Yes,-No|Owner,+Yes,+Yes,+Yes) 6,4.2 ; a>t dash; b>t dash; c>t dash
! Role: a kind of user, with a list of what they may do.

## The number in the address
Mia looks at her order. The address ends with "orders/104". What happens when she types 105?
@ -*; m=mia 1.6,2.8 Mia; p=page(list) 4,4 orders/104; q=page(list) 7,2.6 orders/105; x=max 8.6,4.6 Order of Max; m>p ok; p>q look; x>q dash; q !ask

## The hidden mistake
The server checked that Mia is signed in. It did not check that the order is hers. Now she can read the name and address of Max.
This is one of the most common serious mistakes in web apps, and AI-written code makes it too.
@ q !bad; -p>q; p>q bad

## Test with two accounts
You always need at least two users. Create something as Max, then try to open, change and delete it as Mia, and also without signing in.
@ -*; t=tess 1.2,3 Tess; b=board(*Order of Max,*As Max,*As Mia,*Signed out|Open it,+Works,+Refused,+Refused|Change it,+Works,+Refused,-Works|Cancel it,+Works,+Refused,+Refused) 5.9,4.2 ; t>b go

## Check yourself
? The page for the shop owner has no link in the menu. Is it safe?
- Yes, nobody knows the address -> Addresses can be guessed, shared or found in the page's code.
* No, the server must check the role for each request -> Right. A hidden link is not a lock.
- Yes, if the address is long -> It becomes harder to guess, but one shared link opens it for everybody.

# Twice, or at the same time | Your test has one calm user. Real life has double clicks and crowds.

## The double click
The shop is slow today, so Mia presses Order again. The server gets two requests and does what it was told: two orders, two payments.
@ m=mia 1.4,2.8 Click, click; p=page(cart) 3.8,4 Order; s=server 6.2,2.8 Server; a=parcel 8.6,2.9 First order; b=parcel 8,5 Second order; m>p go twice; p>s go; s>a ok; s>b bad; b !bad

## The last one in stock
One product is left. Mia and Max both press Order in the same second. The server asks "is there one left?" for both, and both times the answer is yes.
@ -*; a=mia 1.6,2.3 Mia; b=max 1.6,4.9 Max; s=server 4.6,3.6 Is one left?; d=tiles(1 left) 7.6,2.4 Stock; e=tiles(−1-) 7.9,4.6 After both; a>s go; b>s go; s>d look; s>e bad
! Race condition: the result depends on who is faster.

## Test it on purpose
Press the button twice, quickly. Then send two requests at the same moment from a small test. This is hard to do by hand, and easy for a computer.
@ -*; r=robot 1.5,3 Two at once; s=server 4.4,4.7 Server; b=board(*Stock: 1,*Expected,*Actual|Orders made,1,-2|Stock after,0,-−1) 7.4,3.3 ; r>s go 2 requests; s>b go

## Other pairs to try
Two tabs, two people who edit the same thing, a page that is reloaded in the middle of a payment. Ask: "What if this happens twice?"
@ -*; b=board(*Two times...,*Expected|Order button,+One order|Same discount code,+Used once|Same email signs up,+Clear message|Two people edit,+Nothing lost silently) 5,4.3

## Check yourself
? The order button turns grey after the first click. Is the double order solved?
- Yes, nobody can click twice -> A reload, a second tab or a repeated request can still send it twice.
* It helps, but the server must also notice the second request -> Right. The page makes it rare. The server makes it impossible.
- It is not needed, people do not double-click -> They do, above all when a page is slow.
`, { colour: 'peach', about: 'Forms, saving, errors, permissions, double clicks.', picture: ['shop'] });

chapter('More than "it works"', String.raw`
# Speed and many users | It is fast with one user and ten products. What about a thousand of each?

## Alone in the shop
You test alone, with ten products in a new database. Every page opens at once.
@ n=noor 1.8,3 Noor, alone; p=page(list) 4.4,4.2 10 products; s=server 7,3 Server; g=gauge(8) 8.7,4.9 Load; n>p go; p>s go

## The big day
A newsletter goes out, and a thousand people arrive in ten minutes. Pages wait for the server, the server waits for the database, and the last ones see an error.
@ -*; c=crowd(8) 1.9,3 Everybody; s=server 5,4.5 Server; g=gauge(94) 7.9,3 Load; c>s go; s>g bad; s !bad
! Load test: sending as much traffic as you expect, to see what happens.

## Try it: open the doors
Add visitors and watch the time that they wait. This is a simple model, but real servers show the same shape: fine, fine, fine, and then suddenly not.
% load

## Measure the slow ones
An average hides pain. If 95 people wait 0.2 seconds and 5 wait 9 seconds, the average is 0.64 seconds, and it looks fine.
So ask: how long do the slowest 5 of 100 wait?
@ -*; b=board(*100 visitors,*Wait|95 people,0.2 seconds|5 people,-9 seconds|Average,0.64 seconds) 4,4 ; m=mia 7.8,3.2 One of the 5; b>m look; m !bad
! 95th percentile: the time that 95 of 100 requests stay under. The other 5 are slower.

## Fill the database
A list that is fast with 10 rows can be slow with 100,000. Test with as much data as you will have in a year. And never do a load test on a live shop or on somebody else's server.
@ -*; a=db 2.4,3 10 rows; b=db 5,4.3 100 000 rows; g=gauge(80) 7.8,3 Same page, slower; a !ok; b>g go; b !ask

## Check yourself
? The average answer takes 0.3 seconds. Is the app fast?
- Yes, 0.3 seconds is quick -> For most, maybe. The average can hide a group that waits very long.
* Look also at the slowest requests -> Right. The slowest 5 of 100 may be your best customers, with the longest order lists.
- Only if the server is new -> The age of the server does not tell you how long people wait.

# Security basics | Testers ask "does it work?" Attackers ask "what else does it do?"

## Text that becomes code
Somebody writes a review. But the text is a small program. If the page shows it without care, it runs in the browser of every visitor.
@ t=thief 1.5,2.8 Attacker; p=page(form) 3.8,3.9 A review; s=server 6.1,2.8 Saved; m=mia 8.5,4 It runs at Mia's; t>p bug; p>s bug; s>m bug; m !bad
! XSS: foreign code that runs in your page because the page shows text without care.

## Words that change the question
The app builds a question to the database by gluing text together. A clever name can change the question to "give me everything".
The cure is known: send the question and the values separately, with parameters.
@ -*; t=thief 1.5,2.8 Attacker; p=page(login) 3.8,3.9 Search field; d=db 6.2,2.8 All customers; b=tiles(all data-) 8.5,4 ; t>p bug; p>d bug; d>b bad; d !bad
! SQL injection: input that changes the question to your database.

## Secrets in the wrong place
A key for your payment service must never be in the page's code or in git. Everything that the browser gets, everybody can read.
@ -*; c=code(4) 2.2,3 Key in the code; l=lock(open) 5,4.4 Open for all; t=thief 7.8,3 Reads it; c>l bad; l>t bad; c !bad

## Your first checks
You do not need to be an expert for these. For anything that holds money, health or private data, ask one.
Only test apps that are yours, or where you have permission.
@ -*; l=lock 1.4,3.4 Start here; b=board(*Try,*Expected|Put <b>hi</b> in each text field,+Shown as plain text|Open data of another user,+Refused|10 wrong passwords,+It slows you down|Search your git for keys,+Nothing found) 6.1,4.3

## Check yourself
? You type <b>hi</b> as your name, and the page shows a bold "hi". What does it mean?
- The page supports nice text -> For a name, that is not wanted. The page treats your text as code.
* The page runs what users type, and that is dangerous -> Right. If bold works, a script may work too.
- Nothing, it is only bold -> Today it is bold. Tomorrow it is a script that reads what Mia types.

# Can everybody use it? | Some people use only a keyboard, some a screen reader, and some are just confused.

## Without a mouse
Put your mouse away. Use only Tab, Enter and the arrow keys. Can you place an order? Do you always see where you are?
@ t=tess 1.7,2.8 Only the keyboard; p=page(form) 4.1,4 Where am I?; q=page(cart) 6.5,2.8 Order button; o=page(ok) 8.7,4 Order placed; t>p go; p>q go; q>o stop; q !bad
! Accessibility: people with a disability can use the app too.

## With a screen reader
A screen reader reads the page aloud. A picture without a description is only "image". A button with only an icon is only "button".
@ -*; m=max 1.7,3.2 Max listens; b=board(*On the page,*What Max hears|Picture of a red bag,-image|Icon: bin,-button|Button: Pay $50,+Pay $50 button) 6.2,4.1 ; m>b go

## Easy to understand
A button can work perfectly, and nobody finds it. Give the app to a person who does not know it, give them a task, and stay silent.
Watch where they stop. Two or three people show you a lot.
@ -*; m=mia 2,3 Find your invoice; p=page(admin) 4.8,4.4 Where is it?; t=tess 7.8,3 Watches, says nothing; m>p look; t>p dash; p !ask
! Usability: how easily people reach their goal.

## Tools help, partly
A free checker finds missing descriptions and weak contrast in seconds. It cannot tell you if the text makes sense. Use the tool, then the keyboard, then a person.
@ -*; r=robot 1.6,2.8 Tool: seconds; t=tess 4.2,4 Keyboard: minutes; m=mia 6.8,2.8 Person: an hour; p=page(ok) 8.8,4; r>t ok; t>m ok; m>p ok

## Check yourself
? An automatic checker finds no accessibility problems. What now?
- Done, everybody can use the app -> A tool finds only a part of the problems. It cannot judge if the page makes sense.
* Try the main journeys with only the keyboard -> Right. It takes minutes and finds problems that tools miss.
- Remove the checker, it is useless -> It is a quick first step. Keep it, and add your own look.

# Other screens, other browsers | Your screen is one of thousands. Choose the few that your users really have.

## Your screen is special
It is large, new and fast, and it has your favourite browser. The shop looks perfect there.
@ n=noor 2,3 Noor; p=page(shop) 4.6,4.3 Large screen; n>p ok; p !ok

## In a hand
On a phone, the page is wider than the screen, and the Pay button is out of sight. For this customer, the shop is closed.
@ h=phone(wide) 7.4,3.1 Where is Pay?; p>h bad; h !bad

## Not only the size
Browsers differ, people make the text larger, fingers are bigger than a mouse pointer, and dates look different in other countries.
@ -*; b=board(*Change,*What breaks|Narrow screen,Things are cut off|Text at 200%,Text over text|Finger,Buttons too close|Other language,Long words and dates|Dark mode,Black text on black) 5,4.4

## Choose with numbers
You cannot test everything. Look at what your visitors use, and take the top few. Without numbers, start with one iPhone, one Android phone and one computer.
@ -*; g=page(bars) 1.8,3 Your visitors; t=tess 4.2,4.2 Chooses; a=phone(cart) 6.2,3 iPhone; b=phone(cart) 7.6,3.8 Android; c=page(cart) 8.9,5 Computer; g>t go; t>a ok; t>b ok; t>c ok

## Check yourself
? Making your browser window small is...
* a good first check, but not the same as a real phone -> Right. It shows most layout problems. Fingers, the keyboard on the screen and slow networks need a phone.
- the same as testing on a phone -> The size is the same. The browser, the touch and the speed are not.
- useless -> It takes ten seconds and finds a lot.
`, { colour: 'pink', about: 'Speed, security, accessibility, other screens.', picture: ['gauge', '78'] });
