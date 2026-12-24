# Castaway Keys

A falling-notes piano trainer for a complete beginner. Notes drift down a torch-lit lagoon onto a keyboard. Your phone stands on the piano's music stand and listens through its microphone, so you play a real piano and it scores what it hears. Ten right in a row sets the shore on fire.

Play it: https://mbwood3.github.io/castaway-keys/

Everything is one file, `index.html`, with no build step. GitHub Pages serves it from `main`, so anything pushed to `main` goes live.

## What's in it

- **The path:** 20 short lessons, from finding middle C to playing with both hands. Each ends on a real tune and adds something to your island. The home screen always shows the next one.
- **71 songs**, all traditional or published before 1929. 17 have an optional simple left hand (marked * below). Learn each hand alone, then join them.
- **Wait for me:** each note waits until you play it. Turn it off to play in time.
- After each song: timing, wrong notes, trouble spots, and a practice loop that speeds up as you get it clean.
- Works with a 76-key Casio WK-210, 61 or 88 keys, or a 2-octave toy piano. Pick yours under Setup.

## How it hears you

- **Microphone** (iPhone, iPad, anything): set it up once under Setup. It listens for C, E and G and tunes itself to your piano.
- **USB** (Chrome or Edge on a computer or Android): connect the keyboard and it reads the keys exactly. iPhone Safari can't do this.
- **Screen:** tap the keys.

With one hand, the mic scores everything. With both hands it scores the melody and shows the left hand as a guide. A phone can follow a melody well, but it can't be certain which low note was underneath, so the app doesn't pretend to know. Over USB, both hands are scored.

## Checking the listening

`tests/listening` plays synthesized keyboards into the app's own detector and scores it: every key from C2 to C7, soft and loud, fast repeats, quick runs, held notes, talking and TV noise, octave mistakes, both hands, and the toy piano. The sounds are generated from fixed seeds, so every run is the same.

```
cd tests/listening
node run.mjs --seed 7,21,99        # needs Playwright with Chromium
```

`results-before.txt` and `results-after.txt` hold the scores from before and after version 2. Run it before and after any change to the listening code, and don't ship one that makes a category worse. `traits.mjs` and `train.py` retrain the part that tells a struck key from a voice.

These are computer-made sounds. They can't tell you how your own piano, room and phone behave.

`node tests/play-everything.mjs` plays every song and lesson through with simulated input.

## Songs

**Christmas:** Silent Night (Franz Xaver Gruber, 1818)*, Deck the Halls (Traditional Welsh, 1700s), We Wish You a Merry Christmas (Traditional English, 1800s or older), God Rest Ye Merry, Gentlemen (Traditional English, 1600s)*, O Christmas Tree (Traditional German, 1500s tune, 1824 words), Carol of the Bells (Mykola Leontovych (Shchedryk), 1916)*

**Island classics:** Hot Cross Buns (Traditional English, 1700s), Mary Had a Little Lamb (Tune attributed to Lowell Mason, 1830s), Twinkle Twinkle Little Star (French folk tune, 1761), Ode to Joy (Ludwig van Beethoven, 1824), Old MacDonald (Traditional, 1917 or older), Frère Jacques (Traditional French, 1700s), London Bridge (Traditional English, 1700s), When the Saints Go Marching In (American spiritual, 1800s), Row, Row, Row Your Boat (Eliphalet Oram Lyte, 1881), Jingle Bells (James Lord Pierpont, 1857), Happy Birthday (Mildred and Patty Hill, 1893)

**Weird ones:** The Snake Charmer (Traditional (Streets of Cairo), 1893)*, Dies Irae (Medieval chant, 1200s)*, Frère Jacques, But Doomed (Gustav Mahler, 1888)*, Pop Goes the Weasel (Traditional English, 1853), Dance of the Sugar Plum Fairy (Pyotr Ilyich Tchaikovsky, 1892), Funeral March of a Marionette (Charles Gounod, 1872)*, The Sorcerer’s Apprentice (Paul Dukas, 1897), Danse Macabre (Camille Saint-Saëns, 1874), Night on Bald Mountain (Modest Mussorgsky, 1867), Entry of the Gladiators (Julius Fučík, 1897), Dance of the Hours (Amilcare Ponchielli, 1876), Flight of the Bumblebee (Nikolai Rimsky-Korsakov, 1900), Haunted Organ Toccata (J. S. Bach, about 1704), Drunken Sailor (Sea shanty, 1830s or older), Greensleeves (Traditional English, 1580), Shave and a Haircut (Traditional, 1899 or older), Funeral March (Frédéric Chopin, 1839)

**Huge:** Also Sprach Zarathustra (Richard Strauss, 1896)*, Beethoven’s Fifth (Ludwig van Beethoven, 1808), Ride of the Valkyries (Richard Wagner, 1870)*, Habanera (Georges Bizet, 1875)*, Toreador Song (Georges Bizet, 1875)*, William Tell Finale (Gioachino Rossini, 1829), New World Largo (Antonín Dvořák, 1893)*, Swan Lake (Pyotr Ilyich Tchaikovsky, 1876)*, Gymnopédie No. 1 (Erik Satie, 1888)*

**Bangers:** Kalinka (Ivan Larionov, 1860), Hava Nagila (Hasidic folk tune, arr. A. Z. Idelsohn, 1918), Tarantella Napoletana (Italian folk dance, 1800s), Hungarian Dance No. 5 (Johannes Brahms, 1869), Maple Leaf Rag (Scott Joplin, 1899), La donna è mobile (Giuseppe Verdi, 1851)*, The Liberty Bell (John Philip Sousa, 1893), Korobeiniki (Russian folk song, 1861), In the Hall of the Mountain King (Edvard Grieg, 1875), Can-Can (Jacques Offenbach, 1858), Für Elise (Ludwig van Beethoven, 1810), The Entertainer (Scott Joplin, 1902)

**Campfire:** House of the Rising Sun (American folk ballad, 1800s, collected 1925)*, Brahms' Lullaby (Johannes Brahms, 1868), Yankee Doodle (Traditional, 1750s), Auld Lang Syne (Scottish folk tune, 1788), Oh! Susanna (Stephen Foster, 1848), Camptown Races (Stephen Foster, 1850), La Cucaracha (Mexican folk song, 1800s), Scarborough Fair (Traditional English, 1800s or older)

**Classical greats:** Promenade (Modest Mussorgsky, 1874), The Blue Danube (Johann Strauss II, 1866)*, Turkish March (W. A. Mozart, 1783), Canon in D (Johann Pachelbel, about 1690), Minuet in G (Christian Petzold, 1725), Morning Mood (Edvard Grieg, 1875), Eine kleine Nachtmusik (W. A. Mozart, 1787), Prelude in C (J. S. Bach, 1722)

Each new song in version 2 was compared note by note with published notation or a transcription of it. Settings and scores are kept in the browser under names starting with `ckl:`.
