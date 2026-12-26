chapter('When a test fails', String.raw`
# Why did it fail? | A red test is a question, not an answer. There are four usual reasons.

## Red
A test failed. Many people change the code at once. Some change the test until it is green. Stop, and find the reason first.
@ r=robot 1.8,2.9 Test; l=light(red) 4.3,4.1 Failed; n=noor 6.8,2.9 And now?; r>l bad; l>n go; n !ask

## A bug in the app
The rule says free shipping at $50, and the shop asks for $5. The test is right and the app is wrong. This is the reason you test for.
@ -*; b=board(*Reason,*What to do|+Bug in the app,Fix the app) 5,3.4 ; bug=bug 8.4,4.6 ; p=page(cart) 1.8,4.2 Wrong price

## A mistake in the test
The button was called "Order" and is now called "Buy". The app works, but the test looks for the old name. Repair the test.
@ -*; r=robot 1.8,4.4 Looks for Order; b=board(*Reason,*What to do|Bug in the app,Fix the app|+Mistake in the test,Fix the test) 5.8,3.8 ; r>b go

## A problem around it
The test database was not started, or the internet was gone. Neither the app nor the test is wrong. Repair the place where the test runs.
@ -*; d=db 1.7,4.6 Not started; d !bad; b=board(*Reason,*What to do|Bug in the app,Fix the app|Mistake in the test,Fix the test|+Problem around it,Fix the setup) 5.9,4.1 ; d>b stop
! Test environment: everything a test needs around it, such as a server, a database and test data.

## Sometimes red, sometimes green
You changed nothing, and the result is different. The test is not stable. It has its own lesson later, because it is a special kind of trouble.
@ -*; r=robot 1.3,4.4 Red? Green?; b=board(*Reason,*What to do|Bug in the app,Fix the app|Mistake in the test,Fix the test|Problem around it,Fix the setup|+Not stable,Find what is random) 5.9,4.6 ; r>b go

## Check yourself
? A test fails with "Cannot connect to database". What is the most likely reason?
- A bug in the app -> Possible, but first check if the database is running.
* A problem around the test -> Right. Start the database and run the test again before you change any code.
- The test expects a wrong value -> It did not get as far as comparing a value.

# A good bug report | "It does not work" helps nobody. Write it so that a stranger can see the bug.

## The bad report
"The checkout is broken!!!" Noor opens the checkout, orders something, and it works. Now two people have lost time.
@ m=max 1.8,2.9 Max; l=mail 4.4,4.2 It is broken!!!; n=noor 7.2,2.9 Works for me; m>l mail; l>n mail; n !ask

## Find the exact steps
Do it again, and write down each step. Then remove steps that are not needed. The shortest way to the bug is the best clue.
@ -*; t=tess 1.4,2.8 Again; a=tiles(1|2|3|4|5) 4.9,3.4 First try: 5 steps; b=tiles(1|4) 8.2,4.9 Needed: 2; t>a go; a>b go
! Reproduce: make a bug happen again, on purpose.

## The parts of a report
A title that says what is wrong, the steps, what you expected, what happened, and where you saw it. Add a screenshot.
@ -*; b=board(*Title,Order of exactly $50 pays for shipping|*Steps,1. Cart of $50.00   2. Open checkout|*Expected,+Shipping is free|*Actual,-Shipping is $5|*Where,Chrome on Windows - test shop) 5,4.5 A good report
! Bug report: steps, expected result and actual result, so that another person can see the bug.

## Facts, not blame
Write what you saw, not who did it. One report for one bug. And say if it always happens or only sometimes.
@ -*; t=tess 1.4,3 Tess; d=doc(4) 3.8,4.2 Clear report; n=noor 6.2,3 Sees it at once; p=page(ok) 8.5,4.2 Fixed today; t>d go; d>n go; n>p ok

## Check yourself
? Which title is the best?
- "Checkout does not work" -> Which part? For whom? Noor cannot start with this.
- "URGENT!!! Please fix" -> It says how you feel, not what is wrong.
* "Order of exactly $50.00 is charged $5 for shipping" -> Right. You almost know where to look.

# What to fix first | Not every bug is an emergency. Two questions put them in order.

## Three bugs, one developer
The list has three bugs, and Noor has time for one today. The newest? The easiest? The one with the loudest reporter?
@ n=noor 1.7,3.4 One day; a=bug 4.4,2.7 Card charged twice; b=bug 6.8,3.9 Typo on the home page; c=bug 8.6,5 Old export fails; n>a look; n>b look; n>c look

## How bad is it?
Severity is the damage. Lost money or lost data is critical. No way to order is high. A typo is low.
@ -*; b=board(*Bug,*Severity|Card charged twice,-Critical|Export for 2019 fails,?Medium|Shop name has a typo,Low) 5,4
! Severity: how much damage a bug does.

## How soon?
Priority is the order of work. It is a decision, and it depends on the day. A typo in the shop's name does little damage, but everybody sees it, and it takes a minute.
@ b=board(*Bug,*Severity,*Priority|Card charged twice,-Critical,1. Now|Shop name has a typo,Low,2. Today|Export for 2019 fails,?Medium,3. Next week) 5,4
! Priority: how soon a bug must be fixed.

## You may also not fix it
A bug that almost nobody sees, with an easy way around, can stay. But decide it, write it down and say it openly.
@ -*; o=boss 1.8,3 Owner; b=board(*Known problem,*Decision|Export for 2019 fails,Not now. Use the old tool) 6,4.1 ; o>b go

## Check yourself
? The logo is broken on the first page, on the day of a big sale. What is it?
- High severity, low priority -> The other way round. No data or money is lost, but everybody sees it today.
* Low severity, high priority -> Right. Little damage, but it should be fixed now.
- Not a bug -> The logo should be there and it is not. That is a bug.

# Finding the cause | You see the smoke. Now look for the fire, step by step.

## Smoke and fire
The page shows a wrong total. The page is only where you see it. The mistake may be far behind.
@ p=page(err) 1.7,2.8 Wrong total; s=server 4.2,4 Server; c=code 6.6,2.8 Price code; d=db 8.8,4 Prices; p>s look; s>c look; c>d look; p !bad

## Cut the way in half
Look in the middle. Does the server send the right total? If yes, the bug is in the page. If no, it is behind the server. One look, and half of the app is innocent.
@ p !; s !look; -s>c; -c>d; c !ask; d !ask

## Keep cutting
The server sends a wrong total. The prices in the database are right. So it is the code between them.
@ s !bad; d !ok; c=code(3); c !bad; s>c look
! Root cause: the first thing that went wrong. Everything else follows from it.

## Fix the cause, not the sign
You could correct the number on the page. Then the email still shows the wrong one. Repair the place where the mistake starts.
@ -*; c=code(3) 2,3 Fix it here; p=page(ok) 5,2.2 Page; m=mail 5.8,4.4 Email; a=page(ok) 8.5,3.4 Invoice; c>p ok; c>m ok; c>a ok

## First a test, then the fix
Write a test that shows the bug. It is red. Then fix the code, and the test turns green. Now you know that it was this bug, and it cannot come back without a red light.
@ -*; r=robot 1.5,2.8 New test; a=light(red) 3.8,3.9 Red: bug is there; c=code 6.1,2.8 Fix; b=light(green) 8.4,3.9 Green: bug is gone; r>a bad; a>c go; c>b ok

## Check yourself
? The total is wrong on the page, in the email and on the invoice. Where do you look first?
- In the page -> The page did not write the email. Look for what all three share.
- In all three places, one after another -> You would repair the same mistake three times.
* In the code that calculates the total -> Right. When all of them are wrong in the same way, they usually share the cause.
`, { colour: 'lime', about: 'Find the reason, report it, decide what comes first.', picture: ['bug'] });

chapter('Keep it working', String.raw`
# Regression | You fix one thing, and another one breaks. Shared code is the reason.

## A small change
The product page shows prices without tax. Noor changes the price code, looks at the product page, and it is right.
@ n=noor 1.8,3 Noor; c=code 4.4,4.3 Price code; p=page(shop) 7.2,2.9 Product page; n>c go; c>p ok; p !ok

## What else uses it?
The cart and the invoice use the same code. They added the tax themselves. Now they add it twice.
@ k=page(cart) 7.8,5 Cart; c>k bad; k !bad; # New feature=Works+, Old feature=Broken!
! Regression: something that worked before, and is broken after a change.

## Run the old tests again
Tests that passed yesterday are worth gold today. Run them after each change. They find the broken cart in a minute, while you still know what you changed.
@ -*; r=robot 1.4,3.2 Runs again; b=board(*Test,*Yesterday,*Today|Product page,-Wrong,+Right|Cart,+Right,-Wrong|Sign in,+Right,+Right) 6,4 ; r>b go
! Regression test: running old tests again to see that nothing broke.

## Which ones?
When there are too many, begin with everything that uses the changed code. Then the journeys that matter most. Before a release, run all of them.
@ -*; c=code(3) 1.8,3.4 Changed; a=page(shop) 4.6,2.2 Uses it: test; b=page(cart) 5.2,4.7 Uses it: test; d=page(login) 8.3,3.4 Does not: later; c>a go; c>b go; c>d dash; a !look; b !look

## Check yourself
? You repaired a bug in the code that sends emails. What do you test?
- Only the email that was wrong -> Other emails use the same code. They may be broken now.
* All emails that use this code -> Right. And keep the new test, so that this bug cannot come back in silence.
- Nothing, it was a small change -> Small changes break things too. The size of the change is not the size of the damage.

# Tests that lie sometimes | A flaky test is red today and green tomorrow, with the same code. Soon nobody believes it.

## Same code, other result
You run the test: red. You run it again: green. You changed nothing.
@ r=robot 1.6,3 Same test; t=tiles(run 1+|run 2-|run 3+|run 4+) 5.8,4.2 Same code; r>t go; t !ask
! Flaky test: a test that sometimes passes and sometimes fails with the same code.

## Usually it is time
The test looks for "Thank you" after one second. Most days the page needs half a second. On a slow day it needs two.
The other usual reasons are test data that is shared, today's date, random values, and tests that need a certain order.
@ -*; r=robot 1.6,2.8 Looks after 1 s; c=clock(2) 4,4 Page needs 2 s; p=page(load) 6.6,2.8 Not ready; r>c go; c>p bad; p !bad

## Try it: run it a few times
Run this test several times. Then let it wait for the page instead of the clock, and run it again.
% flaky

## Why it is dangerous
People learn that red means nothing. Then a real bug turns the test red, and somebody says: "Ah, that one. Run it again."
@ -*; l=light(red) 2,3 Red again; n=noor 4.6,4.2 It is always red; b=bug 7.4,3.1 A real bug; l>n go; b>l dash; n !ask; b !bad

## What to do
Repair it soon. If you cannot, put it aside where everybody can see it, and write down why. Do not hide it with "try three times". The app itself may be the unstable part.
@ -*; b=board(*Reason,*Repair|Waits a fixed time,Wait until the thing is there|Shared test data,Each test makes its own|Uses today's date,Set a fixed date|Needs another test first,Make it stand alone) 5,4.3

## Check yourself
? A test fails once and passes the second time. What is the best next step?
- Nothing, it is green now -> Something is random: the test, the setup or your app. Your customers may meet it too.
- Delete the test -> Then you also lose what it checks.
* Find out what was different between the two runs -> Right. Look at the time, the data and the order of the tests.

# Tests that run themselves | People forget. Let a computer run the tests for each change.

## By hand
You planned to run the tests before each release. Then it was late, the change was small, and you forgot.
@ n=noor 2,3 It is late; g=gate(open) 4.8,4.4 Nobody checks; s=shop 7.9,3 Live shop; n>g bug; g>s bug; s !bad

## A line with a gate
Now each change goes onto a belt. A computer builds the app, runs the tests, and opens the gate only when all of them pass.
This is continuous integration, or CI.
@ -*; n=noor 1.1,2.3 Noor; b=belt 4,3.7 Build and test; g=gate 6.8,5 Gate; s=shop 8.6,3.2 Live shop; n>b go; b>g bad; g>s stop
! CI: a computer builds and tests each change, without anybody asking for it.

## Red stops, green goes
A red run tells you which change broke what, minutes after you made it. A green run goes on to the shop.
@ g=gate(open); b>g ok; g>s ok; g !ok; s !ok

## Fast first
Put the quick tests in front, so that you hear bad news early. The slow ones follow. If everything takes an hour, people find ways around it.
@ -*; a=cube(mint) 1.6,2.7 Unit: seconds; b=joint 4.1,3.9 Integration: a minute; c=page(shop) 6.6,2.7 End-to-end: minutes; d=light(green) 8.8,3.8 Release; a>b ok; b>c ok; c>d ok

## Check yourself
? What does CI need to be useful?
- As many tests as possible -> A few good tests that people trust help more than many that are slow or flaky.
* Tests that people trust, and a rule that red stops the release -> Right. A red light that everybody drives through is only decoration.
- An expensive server -> Many code hosts have a free amount that is enough for a small project.

# After the release | Your tests pass and the shop is online. Now real life begins.

## The first minutes
Right after a release, check a few vital things in the live app: does it open, can I sign in, does the list load? If not, go back to the old version.
@ t=tess 1.7,2.9 Tess; s=shop 4.6,4.3 New version; b=board(*Smoke test,*|Shop opens,+Yes|Sign in works,+Yes|Products load,+Yes) 7.8,3.4 ; t>s look; s>b go
! Smoke test: a few quick checks that show if the most important things work at all.

## Not for everybody at once
Give the new version to 5 of 100 visitors first. If their errors go up, stop, and 95 people never noticed.
@ -*; a=crowd(8) 2.2,2.8 95 of 100; b=max 2.2,5 5 of 100; o=shop 6,2.4 Old version; n=shop 7.4,4.8 New version; a>o ok; b>n go; n !look
! Canary release: a few users get the new version first.

## Let the app tell you
Most users who meet an error do not write to you. They leave. So the app should report errors itself, and somebody should get a message when there are many.
@ -*; s=shop 2,3 Live shop; g=gauge(75) 4.8,4.4 Errors per minute; m=mail 7.2,3 Alert; n=noor 9,4.2 Noor; s>g bad; g>m bad; m>n mail
! Monitoring: watching the live app, so that you hear about problems before your users tell you.

## Each surprise becomes a test
A bug that customers found shows a gap in your tests. Fix it, add a test, and the gap is closed.
@ -*; b=bug 1.8,3 Found live; d=doc(3) 4.2,4.2 New use case; r=robot 6.6,3 New test; g=light(green) 8.8,4.1 Never again; b>d go; d>r go; r>g ok

## Check yourself
? All tests passed before the release. Why check again after it?
- The tests may have been wrong -> Possible, but there is a simpler reason.
* The live app has other settings, other data and real users -> Right. A missing setting on the live server is not visible in your tests.
- It is not needed -> A few quick checks take a minute. A shop that is closed all night costs more.

# QA when AI writes the code | AI builds a feature in minutes. The question "does it really work?" is now the main work.

## Fast and sure of itself
The AI says: "Done! The checkout works now." It is quick, and the text sounds certain. Often it is right. But this sentence is not a test.
@ n=noor 1.7,2.9 Noor; r=robot 4.1,4.1 AI: Done!; p=page(cart) 6.7,2.9 New checkout; n>r go; r>p go; p !ask

## The same mistake twice
Ask the AI to write the code and then the tests, and it may repeat its own misunderstanding. The code says "more than 50", the test expects "more than 50", and everything is green.
@ -*; r=robot 1.6,3.4 One AI; c=code(3) 4.4,2.3 Code: more than 50; t=doc(4) 4.8,5 Test: more than 50; l=light(green) 8,3.6 Green, but wrong; r>c bug; r>t bug; c>l ok; t>l ok; l !bad

## You bring the right answer
The one thing that AI cannot know is what you want. You say what is correct, before the tests are written. That is the most valuable part of QA, and it needs no code.
@ -*; o=boss 1.6,2.8 You decide; d=doc(4) 4,4 $50 or more; r=robot 6.4,2.8 AI writes the test; l=light(red) 8.7,4 Red: a real bug; o>d go; d>r go; r>l bad; d !ok

## This is what QA Mentor does
QA Mentor is a plugin for Claude Code. It reads your code, lists the use cases and asks you what each one should do. Then it tests them, shows what is broken, and explains the idea behind each failure.
Type /qa-mentor:map in your project to begin.
@ -*; a=doc(4) 1.5,2.8 map: you confirm; b=robot 3.9,3.9 test: it runs them; c=page(bars) 6.3,2.8 dashboard: what is broken; d=noor 8.6,3.9 learn: why; a>b go; b>c go; c>d go

## A small plan for tomorrow
You do not need all of this at once. Take your most important feature and do these five things.
@ -*; b=board(*Tomorrow|1. Write 5 use cases with expected results|2. Test them by hand and reload each page|3. Try the limits and the wrong values|4. Make the most important one automatic|5. Run it after each change) 5,4.6

## Check yourself
? An AI wrote a feature and 20 green tests for it. What do you do?
- Release it, 20 tests are a lot -> Twenty tests can all expect the same wrong thing.
* Read what the tests expect, and compare it with what you want -> Right. You do not need to read all the code. Read the expected results.
- Throw the tests away and test by hand only -> The tests are useful once you know that they expect the right things.
`, { colour: 'aqua', about: 'Regression, flaky tests, CI, and code written by AI.', picture: ['robot'] });
