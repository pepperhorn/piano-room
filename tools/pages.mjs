// Writes guide.html, sitemap.xml, llms.txt and robots.txt into site/, using the lessons and repairs in the app. Run it after changing those. --check only compares.
import path from 'path'; import { GUIDES } from '../site/js/data.js'; import { buildShop } from '../site/js/shop.js'; import { render, output, steps, table, figure } from './page.mjs';
const jobs = buildShop({}, {}).jobs, g = id => { const x = GUIDES.find(x => x.id === id); return steps(x.steps); };
output(path.resolve(import.meta.dirname, '../site'), render({
  site: 'piano', name: 'Piano workshop', image: 'img/share.jpg',
  title: 'How a Piano Works: Action, Repair and Tuning Guide', h1: 'How a piano works, and how to repair and tune one',
  desc: 'A plain-language guide to the upright piano: what happens when you press a key, why keys stick or sound harsh, 13 common repairs, and how tuning works.',
  intro: 'Press a key and a felt hammer flies at the strings, the strings shake a wooden soundboard, and the room fills with sound. This guide covers each step, the common faults of an old upright, and how a tuner puts it right.',
  cta: 'Try it in the 3D workshop', fonts: 'https://fonts.googleapis.com/css2?family=Besley:wght@600&family=Instrument+Sans:wght@400;600&display=swap',
  css: '--bg:light-dark(#fdfcf9,#1b1a1c);--ink:light-dark(#201b1c,#f2ede6);--mute:light-dark(#645a58,#b5aba4);--line:light-dark(#d3cac2,#454045);--acc:light-dark(#9c1c2b,#e8737c);--band:#5d1420;--onband:#fff;--head:Besley;--text:"Instrument Sans"',
  sections: [
    { id: 'note', title: 'What happens when you press a piano key', lead: 'A piano key is a lever. It sets off a chain of parts, called the action, that throws a hammer at the strings and then lets go of it.', html: g('note') + figure('img/one-note.jpg', 960, 600, 'Cutaway of one upright piano note, with the key, wippen, jack, hammer and damper labelled', 'One note, cut away in the workshop.') },
    { id: 'sound', title: 'How the strings and soundboard make the sound', html: g('sound') },
    { id: 'repairs', title: `${jobs.length} common piano faults and how they are fixed`, lead: 'These are the jobs on the old upright in the workshop, with what you would notice and what a technician does.', html: table(['Fault', 'What you notice', 'The repair'], jobs.map(j => [j.title, j.hear, j.steps.join(' ')]), 1) + figure('img/repair.jpg', 960, 600, 'Worn piano hammers with a voicing tool in the 3D workshop', 'Reshaping packed hammer felt.') },
    { id: 'order', title: 'The order to restore an old piano', lead: 'Start with cleaning and safety, make every note work, and leave tuning until last.', html: g('fix') },
    { id: 'tuning', title: 'How a piano is tuned', lead: 'A tuner sets one note from a fork, tunes one octave from it, copies that outward, then matches the strings within each note.', html: g('tuning') + figure('img/tuning.jpg', 960, 600, 'A tuning lever on a piano tuning pin in the 3D workshop', 'Tuning one string with the lever.') },
    { id: 'voicing', title: 'Why old piano hammers sound harsh', html: g('voicing') },
    { id: 'player', title: 'How a player piano reads a paper roll', html: g('player') },
  ],
  faq: [
    ['What is the Piano workshop?', 'It is a free 3D simulation of an upright piano in a small repair shop. You can play it, take it apart, watch one note work in slow motion, do 13 repairs, tune all 226 strings and hear every change. It runs in a web browser on a computer or phone.'],
    ['Why are my piano keys sticking?', 'The usual cause on an old upright is swollen cloth around the guide pin at the front of the key. A technician lifts the key off, squeezes the cloth gently with key-easing pliers and polishes the pin, so the key falls by its own weight again.'],
    ['Why does an old piano sound bright and thin?', 'Years of playing pack the hammer felt hard and cut grooves in it. Hard felt leaves the string sooner, which brings out the high partials. Filing the hammers back to shape and loosening the felt with needles makes the tone warmer.'],
    ['How many strings does a piano have?', 'It varies by model. The 88-key upright in this workshop has 226, because most notes from the tenor up have three strings each and the bass notes have fewer.'],
    ['Why is tuning the last job when restoring a piano?', 'Almost every other repair can shift the pitch. New strings also stretch, so they need tuning several times before they settle.'],
    ['What are the beats a piano tuner listens for?', 'When two strings are slightly out of tune with each other, the sound swells and fades. Each swell is a beat. The beats slow down as the strings get closer and stop when they match.'],
    ['Can I practise piano tuning online?', 'Yes. In the workshop you can mute two strings of a note, turn the lever on the third and listen for the beats to stop. It teaches the listening and the order of work, but not the feel of a real tuning pin.'],
    ['Does the workshop work with a MIDI keyboard?', 'Yes, in a browser that supports Web MIDI, such as Chrome or Edge. You can also click the keys or use a computer keyboard.'],
  ],
  facts: ['Free to use in a browser on a computer or phone, with nothing to install', `${jobs.length} repairs, 226 separately tuned strings, and before and after comparison`, 'Player piano with built-in rolls and MusicXML import', 'Code: https://github.com/pepperhorn/piano-room (MIT licence)'],
  notes: ['This guide describes a simulation made for learning. Strings under tension can hurt you, so leave repairs on a real piano to a technician.', 'Piano sounds: <a href="https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html">Salamander Grand Piano</a> by Alexander Holm, <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>, adapted, and Upright Piano KW by FreePats, CC0.'],
}));
