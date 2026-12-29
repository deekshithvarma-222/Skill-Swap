const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Skill = require('./models/Skill');
const Listing = require('./models/Listing');
const Session = require('./models/Session');
const Review = require('./models/Review');

function daysFromNowUtc(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

async function recalculateRatings(userIds) {
  const stats = await Review.aggregate([
    { $match: { reviewee: { $in: userIds } } },
    {
      $group: {
        _id: '$reviewee',
        averageRating: { $avg: '$rating' },
        ratingCount: { $sum: 1 },
      },
    },
  ]);

  const statsMap = new Map(stats.map((s) => [s._id.toString(), s]));
  await Promise.all(
    userIds.map((uid) => {
      const entry = statsMap.get(uid.toString());
      return User.findByIdAndUpdate(uid, {
        averageRating: entry ? Number(entry.averageRating.toFixed(2)) : 0,
        ratingCount: entry ? entry.ratingCount : 0,
      });
    })
  );
}

async function seed({ connect = true, disconnect = true } = {}) {
  try {
    if (connect) {
      await connectDB();
    }
    console.log('Clearing existing SkillSwap collections...');

    await Promise.all([
      Review.deleteMany({}),
      Session.deleteMany({}),
      Listing.deleteMany({}),
      Skill.deleteMany({}),
      User.deleteMany({}),
    ]);

    console.log('Creating users (1 Admin, 1 Moderator, 5 Students)...');
    const admin = await User.create({
      name: 'System Admin',
      email: 'admin@skillswap.edu',
      password: 'Admin@12345',
      role: 'admin',
      department: 'Platform Administration',
      year: 'Staff',
      bio: 'SkillSwap platform administrator.',
    });

    const moderator = await User.create({
      name: 'Campus Moderator',
      email: 'mod@skillswap.edu',
      password: 'Mod@12345',
      role: 'moderator',
      department: 'Student Affairs',
      year: 'Staff',
      bio: 'Reviews skill catalogue and community feedback.',
    });

    const deekshith = await User.create({
      name: 'Deekshith',
      email: 'deekshith@skillswap.edu',
      password: 'Student@123',
      role: 'student',
      department: 'Computer Science',
      year: '3rd Year',
      bio: 'Frontend builder passionate about semantic HTML, React, and clean UI.',
    });

    const nikhil = await User.create({
      name: 'Nikhil',
      email: 'nikhil@skillswap.edu',
      password: 'Student@123',
      role: 'student',
      department: 'Media & Design',
      year: '3rd Year',
      bio: 'Video editor and UI/UX motion designer looking to strengthen web fundamentals.',
    });

    const sandeep = await User.create({
      name: 'Sandeep',
      email: 'sandeep@skillswap.edu',
      password: 'Student@123',
      role: 'student',
      department: 'Information Technology',
      year: '3rd Year',
      bio: 'Campus speaker & video creator diving into full-stack web and Python.',
    });

    const ananya = await User.create({
      name: 'Ananya',
      email: 'ananya@skillswap.edu',
      password: 'Student@123',
      role: 'student',
      department: 'Electronics',
      year: '2nd Year',
      bio: 'Python enthusiast, robotics club member, & hobbyist video creator.',
    });

    const priya = await User.create({
      name: 'Priya',
      email: 'priya@skillswap.edu',
      password: 'Student@123',
      role: 'student',
      department: 'AI & Data Science',
      year: '4th Year',
      bio: 'ML mentor and DSA peer tutor learning creative media and music.',
    });

    console.log('Creating sample skills (9 skills)...');
    const skills = await Skill.insertMany([
      {
        name: 'HTML',
        category: 'Web Development',
        description: 'Semantic HTML5, accessibility, and modern page structure.',
        createdBy: admin._id,
      },
      {
        name: 'React.js',
        category: 'Web Development',
        description: 'Component architecture, hooks, state management, and SPAs.',
        createdBy: admin._id,
      },
      {
        name: 'Video Editing',
        category: 'Creative Media',
        description: 'Storytelling, cuts, color grading, and transitions in Premiere/DaVinci.',
        createdBy: moderator._id,
      },
      {
        name: 'UI/UX Design',
        category: 'Design',
        description: 'Wireframing, Figma components, prototyping, and visual hierarchy.',
        createdBy: admin._id,
      },
      {
        name: 'Python Programming',
        category: 'Programming',
        description: 'Core Python, scripting, APIs, and automation.',
        createdBy: admin._id,
      },
      {
        name: 'Public Speaking',
        category: 'Communication',
        description: 'Stage presence, technical presentations, and hackathon pitch delivery.',
        createdBy: moderator._id,
      },
      {
        name: 'Acoustic Guitar',
        category: 'Music',
        description: 'Chords, strumming patterns, fingerstyle, and rhythm fundamentals.',
        createdBy: moderator._id,
      },
      {
        name: 'Machine Learning',
        category: 'AI & Data Science',
        description: 'Supervised models, feature engineering, scikit-learn, and evaluation.',
        createdBy: admin._id,
      },
      {
        name: 'Data Structures',
        category: 'Computer Science',
        description: 'Trees, graphs, dynamic programming, and interview problem solving.',
        createdBy: admin._id,
      },
    ]);

    const skillByName = Object.fromEntries(skills.map((s) => [s.name, s]));

    console.log('Creating sample listings (19 listings across levels & modes)...');
    await Listing.insertMany([
      // Deekshith: offers HTML & React.js, requests Video Editing & UI/UX Design
      {
        user: deekshith._id,
        skill: skillByName['HTML']._id,
        type: 'offer',
        level: 'advanced',
        mode: 'online',
        availability: 'Weekdays 6:00 PM - 8:00 PM',
        description: 'Hands-on semantic HTML5, forms, accessibility, and responsive layouts.',
      },
      {
        user: deekshith._id,
        skill: skillByName['React.js']._id,
        type: 'offer',
        level: 'intermediate',
        mode: 'both',
        availability: 'Weekends 3:00 PM - 6:00 PM',
        description: 'Building interactive React components, custom hooks, and API integration.',
      },
      {
        user: deekshith._id,
        skill: skillByName['Video Editing']._id,
        type: 'request',
        level: 'beginner',
        mode: 'online',
        availability: 'Weekdays evenings or weekends',
        description: 'Looking to learn timeline editing and smooth transitions for project demos.',
      },
      {
        user: deekshith._id,
        skill: skillByName['UI/UX Design']._id,
        type: 'request',
        level: 'beginner',
        mode: 'online',
        availability: 'Evenings after 7 PM',
        description: 'Want to learn Figma auto-layout and design systems.',
      },

      // Nikhil: offers Video Editing & UI/UX Design, requests HTML & Public Speaking
      {
        user: nikhil._id,
        skill: skillByName['Video Editing']._id,
        type: 'offer',
        level: 'advanced',
        mode: 'online',
        availability: 'Tue/Thu 5:00 PM - 8:00 PM',
        description: 'Premiere Pro & DaVinci Resolve workflow, pacing, and color correction.',
      },
      {
        user: nikhil._id,
        skill: skillByName['UI/UX Design']._id,
        type: 'offer',
        level: 'intermediate',
        mode: 'both',
        availability: 'Fri/Sat 4:00 PM - 7:00 PM',
        description: 'Clean Figma prototypes, typography, and micro-interaction specs.',
      },
      {
        user: nikhil._id,
        skill: skillByName['HTML']._id,
        type: 'request',
        level: 'beginner',
        mode: 'online',
        availability: 'Weekends flexible',
        description: 'Want to build my personal portfolio site from scratch using clean HTML.',
      },
      {
        user: nikhil._id,
        skill: skillByName['Public Speaking']._id,
        type: 'request',
        level: 'beginner',
        mode: 'online',
        availability: 'Mon/Wed evenings',
        description: 'Preparing for design critique presentations.',
      },

      // Sandeep: offers Video Editing & Public Speaking, requests HTML & Python Programming
      {
        user: sandeep._id,
        skill: skillByName['Video Editing']._id,
        type: 'offer',
        level: 'intermediate',
        mode: 'online',
        availability: 'Mon/Thu 6:30 PM - 8:30 PM',
        description: 'YouTube-style storytelling, B-roll pacing, and clean audio mixing.',
      },
      {
        user: sandeep._id,
        skill: skillByName['Public Speaking']._id,
        type: 'offer',
        level: 'advanced',
        mode: 'both',
        availability: 'Tue/Sat 5:00 PM - 7:00 PM',
        description: 'Structuring technical talks, slide pacing, and confident Q&A delivery.',
      },
      {
        user: sandeep._id,
        skill: skillByName['HTML']._id,
        type: 'request',
        level: 'beginner',
        mode: 'online',
        availability: 'Weekdays after 6 PM',
        description: 'Want to build responsive landing pages and semantic forms.',
      },
      {
        user: sandeep._id,
        skill: skillByName['Python Programming']._id,
        type: 'request',
        level: 'intermediate',
        mode: 'both',
        availability: 'Weekends morning or evening',
        description: 'Looking to automate scripts and build Flask/FastAPI backends.',
      },

      // Ananya: offers Python Programming & Video Editing, requests Public Speaking & React.js
      {
        user: ananya._id,
        skill: skillByName['Python Programming']._id,
        type: 'offer',
        level: 'advanced',
        mode: 'both',
        availability: 'Weekends 10:00 AM - 1:00 PM',
        description: 'Python scripting, REST APIs, and clean data-processing pipelines.',
      },
      {
        user: ananya._id,
        skill: skillByName['Video Editing']._id,
        type: 'offer',
        level: 'intermediate',
        mode: 'offline',
        availability: 'Mon/Wed 4:00 PM at Media Lab',
        description: 'Short-form campus event reels and audio syncing.',
      },
      {
        user: ananya._id,
        skill: skillByName['Public Speaking']._id,
        type: 'request',
        level: 'beginner',
        mode: 'online',
        availability: 'Evenings after 6 PM',
        description: 'Preparing for hackathon pitch presentations.',
      },
      {
        user: ananya._id,
        skill: skillByName['React.js']._id,
        type: 'request',
        level: 'beginner',
        mode: 'both',
        availability: 'Weekends afternoon',
        description: 'Want to build dashboards for IoT sensor data.',
      },

      // Priya: offers Machine Learning, Data Structures, Python; requests Video Editing & Acoustic Guitar
      {
        user: priya._id,
        skill: skillByName['Machine Learning']._id,
        type: 'offer',
        level: 'advanced',
        mode: 'online',
        availability: 'Tue/Thu 7:00 PM - 9:00 PM',
        description: 'Regression, classification pipelines, and Kaggle notebook walkthroughs.',
      },
      {
        user: priya._id,
        skill: skillByName['Data Structures']._id,
        type: 'offer',
        level: 'advanced',
        mode: 'both',
        availability: 'Sat/Sun 11:00 AM - 2:00 PM',
        description: 'Graph traversal, trees, sliding window, and coding interview prep.',
      },
      {
        user: priya._id,
        skill: skillByName['Video Editing']._id,
        type: 'request',
        level: 'beginner',
        mode: 'online',
        availability: 'Weekends flexible',
        description: 'Need help creating crisp ML project walkthrough videos.',
      },
    ]);

    console.log('Creating sample sessions (8 sessions across statuses)...');
    const session1 = await Session.create({
      teacher: deekshith._id,
      learner: nikhil._id,
      skill: skillByName['HTML']._id,
      date: daysFromNowUtc(-6),
      startTime: '17:00',
      durationMinutes: 60,
      mode: 'online',
      status: 'completed',
      notes: 'Semantic tags and portfolio page structure walkthrough.',
    });

    const session2 = await Session.create({
      teacher: sandeep._id,
      learner: priya._id,
      skill: skillByName['Video Editing']._id,
      date: daysFromNowUtc(-4),
      startTime: '19:00',
      durationMinutes: 45,
      mode: 'online',
      status: 'completed',
      notes: 'Screen recording cleanup, jump cuts, and audio leveling for ML demos.',
    });

    const session3 = await Session.create({
      teacher: ananya._id,
      learner: sandeep._id,
      skill: skillByName['Python Programming']._id,
      date: daysFromNowUtc(-3),
      startTime: '11:00',
      durationMinutes: 60,
      mode: 'offline',
      status: 'completed',
      notes: 'Automating CSV parsing and REST requests in Python.',
    });

    const session4 = await Session.create({
      teacher: nikhil._id,
      learner: deekshith._id,
      skill: skillByName['UI/UX Design']._id,
      date: daysFromNowUtc(-2),
      startTime: '16:00',
      durationMinutes: 60,
      mode: 'online',
      status: 'completed',
      notes: 'Glassmorphism component spacing and color contrast review.',
    });

    await Session.create({
      teacher: nikhil._id,
      learner: deekshith._id,
      skill: skillByName['Video Editing']._id,
      date: daysFromNowUtc(-1),
      startTime: '18:00',
      durationMinutes: 60,
      mode: 'online',
      status: 'confirmed',
      notes: 'Past confirmed session ready to be marked completed and reviewed.',
    });

    await Session.create({
      teacher: sandeep._id,
      learner: ananya._id,
      skill: skillByName['Public Speaking']._id,
      date: daysFromNowUtc(3),
      startTime: '17:30',
      durationMinutes: 45,
      mode: 'online',
      status: 'confirmed',
      notes: 'Hackathon pitch dry run and slide timing feedback.',
    });

    await Session.create({
      teacher: deekshith._id,
      learner: sandeep._id,
      skill: skillByName['HTML']._id,
      date: daysFromNowUtc(5),
      startTime: '18:30',
      durationMinutes: 60,
      mode: 'online',
      status: 'pending',
      notes: 'Semantic HTML5 forms, ARIA labels, and responsive grid basics.',
    });

    await Session.create({
      teacher: nikhil._id,
      learner: deekshith._id,
      skill: skillByName['Video Editing']._id,
      date: daysFromNowUtc(7),
      startTime: '15:00',
      durationMinutes: 60,
      mode: 'online',
      status: 'pending',
      notes: 'Color grading & audio ducking deep dive.',
    });

    console.log('Creating sample reviews & recalculating user ratings...');
    await Review.insertMany([
      {
        session: session1._id,
        reviewer: nikhil._id,
        reviewee: deekshith._id,
        rating: 5,
        comment: 'Crystal clear explanation of semantic HTML and responsive grids!',
      },
      {
        session: session2._id,
        reviewer: priya._id,
        reviewee: sandeep._id,
        rating: 5,
        comment: 'Super practical pacing tips—cut my project demo editing time in half.',
      },
      {
        session: session3._id,
        reviewer: sandeep._id,
        reviewee: ananya._id,
        rating: 4,
        comment: 'Great hands-on Python scripting walkthrough with real examples.',
      },
      {
        session: session3._id,
        reviewer: ananya._id,
        reviewee: sandeep._id,
        rating: 4,
        comment: 'Engaged learner, asked sharp questions and built the script live.',
      },
      {
        session: session4._id,
        reviewer: deekshith._id,
        reviewee: nikhil._id,
        rating: 5,
        comment: 'Awesome eye for spacing, typography, and dark UI hierarchy.',
      },
    ]);

    await recalculateRatings([deekshith._id, nikhil._id, sandeep._id, ananya._id, priya._id]);

    console.log('Seed completed successfully!');
    console.log('--- Demo Credentials ---');
    console.log('Admin:     admin@skillswap.edu / Admin@12345');
    console.log('Moderator: mod@skillswap.edu / Mod@12345');
    console.log('Student 1: deekshith@skillswap.edu / Student@123');
    console.log('Student 2: nikhil@skillswap.edu / Student@123');
    console.log('Student 3: sandeep@skillswap.edu / Student@123');
    console.log('Student 4: ananya@skillswap.edu / Student@123');
    console.log('Student 5: priya@skillswap.edu / Student@123');
  } catch (err) {
    console.error('Seed failed:', err);
    process.exitCode = 1;
    throw err;
  } finally {
    if (disconnect) {
      await mongoose.disconnect();
    }
  }
}

if (require.main === module) {
  seed().catch(() => {
    process.exit(1);
  });
}

module.exports = seed;
