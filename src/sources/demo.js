// src/sources/demo.js: made-up data for stage 1, so the UI can be built and
// tested before any real account is connected. Dates are always relative to
// "now", so the red/amber color coding always has something to show.
//
// Testing tip: start the app with JARVIS_FAIL=email (or calendar/assignments)
// to see how a panel looks when its source fails ("SIGNAL LOST").

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Returns a Date that's `days` from now at a specific clock time.
function at(days, hours, minutes = 0) {
  const d = new Date(Date.now() + days * DAY);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
}

function assignments() {
  const now = Date.now();
  return [
    { id: 'demo-1', title: 'Problem Set 7: Linked Structures', course: 'CSE 214', due: new Date(now + 5 * HOUR + 20 * 60000).toISOString() },
    { id: 'demo-2', title: 'Lab 9 Report: Titration Curves', course: 'CHE 133', due: new Date(now + 20 * HOUR).toISOString() },
    { id: 'demo-3', title: 'Reading Response: Chapter 11', course: 'WRT 102', due: at(2, 23, 59) },
    { id: 'demo-4', title: 'Homework 10: Integration by Parts', course: 'MAT 126', due: at(3, 9, 0) },
    { id: 'demo-5', title: 'Quiz 6 (online)', course: 'PHY 131', due: at(5, 17, 0) },
    { id: 'demo-6', title: 'Project Milestone 2: Design Doc', course: 'CSE 214', due: at(8, 23, 59) },
    { id: 'demo-7', title: 'Essay Draft 3', course: 'WRT 102', due: at(12, 12, 0) },
  ];
}

function calendar() {
  return [
    { title: 'CSE 214 Lecture', start: at(0, 10, 0), end: at(0, 11, 20), location: 'Javits 100' },
    { title: 'Office hours: Prof. Alvarez', start: at(0, 15, 30), end: at(0, 16, 30), location: 'New CS 220' },
    { title: 'MAT 126 Recitation', start: at(1, 9, 0), end: at(1, 9, 53), location: 'Physics P117' },
    { title: 'Study group: CHE 133', start: at(1, 19, 0), end: at(1, 21, 0), location: 'Melville Library' },
    { title: 'PHY 131 Lecture', start: at(2, 13, 0), end: at(2, 14, 20), location: 'ESS 001' },
    { title: 'Club meeting', start: at(3, 18, 30), end: at(3, 19, 30), location: 'SAC 302' },
    { title: 'Advising appointment', start: at(4, 11, 0), end: at(4, 11, 30), location: 'ECC 1st floor' },
    { title: 'Family dinner', start: at(6, 18, 0), end: at(6, 20, 0), location: '' },
  ];
}

function email() {
  const now = Date.now();
  const gmail = 'https://mail.google.com/mail/u/0/#inbox';
  return [
    { from: 'CSE 214 (Brightspace)', subject: 'Grade posted: Problem Set 6', snippet: 'Your submission for Problem Set 6 has been graded. Score: 46/50. Feedback is available in the assignment.', date: new Date(now - 1.5 * HOUR).toISOString(), url: gmail, tags: ['GRADE'] },
    { from: 'Prof. Maria Alvarez', subject: 'Office hours moved to 3:30 today', snippet: 'Hi all, I have a department meeting so today’s office hours will start at 3:30 instead of 2:00.', date: new Date(now - 4 * HOUR).toISOString(), url: gmail, tags: ['PROF'] },
    { from: 'MAT 126 Announcements', subject: 'Midterm 2 exam room assignments', snippet: 'Students with last names A–L will take the exam in Javits 100, M–Z in Harriman 137.', date: new Date(now - 9 * HOUR).toISOString(), url: gmail, tags: ['EXAM'] },
    { from: 'Registrar', subject: 'Spring enrollment appointment', snippet: 'Your enrollment appointment for the Spring semester is now available in SOLAR.', date: new Date(now - 1.2 * DAY).toISOString(), url: gmail, tags: ['OFFICE'] },
    { from: 'CHE 133 TA', subject: 'Lab 9 deadline extended', snippet: 'Because of the equipment issue on Tuesday, the Lab 9 report deadline is extended by 24 hours.', date: new Date(now - 1.6 * DAY).toISOString(), url: gmail, tags: ['DEADLINE'] },
    { from: 'PHY 131 (Brightspace)', subject: 'New announcement: Quiz 6 topics', snippet: 'Quiz 6 covers rotational motion and torque (sections 10.1–10.6).', date: new Date(now - 2.3 * DAY).toISOString(), url: gmail, tags: ['ANNOUNCEMENT'] },
    { from: 'Division of Information Technology', subject: 'Scheduled maintenance this weekend', snippet: 'Brightspace will be unavailable Saturday from 1:00 AM to 5:00 AM for maintenance.', date: new Date(now - 3 * DAY).toISOString(), url: gmail, tags: ['OFFICE'] },
    { from: 'WRT 102 (Brightspace)', subject: 'Feedback available: Essay Draft 2', snippet: 'Your instructor left comments on Essay Draft 2.', date: new Date(now - 4.5 * DAY).toISOString(), url: gmail, tags: ['FEEDBACK'] },
  ];
}

const makers = { assignments, calendar, email };

// Pretend to fetch over the network: wait a random 0.4–2 seconds, so the
// boot log shows each source arriving at a different moment.
async function load(name) {
  if (!makers[name]) throw new Error(`Unknown source "${name}"`);
  await new Promise((resolve) => setTimeout(resolve, 400 + Math.random() * 1600));
  if (process.env.JARVIS_FAIL === name) {
    throw new Error('Demo failure: no connection to source');
  }
  return makers[name]();
}

module.exports = { load };
