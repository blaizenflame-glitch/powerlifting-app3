import React, { useState, useEffect } from 'react';
import { 
  Activity, 
  Dumbbell, 
  Save, 
  AlertCircle,
  AlertTriangle,
  CheckCircle,
  LogOut,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  RefreshCw,
  X,
  Heart
} from 'lucide-react';

/**
 * UTILITIES & CONSTANTS
 */

// API Key for Gemini (Provided by environment at runtime)
const apiKey = ""; 

// Simple ID generator
const generateId = () => Math.random().toString(36).substr(2, 9);

// Lbs to Kg converter
const toKg = (lbs) => (lbs ? (lbs / 2.20462).toFixed(1) : 0);

// RPE to RIR converter (and vice versa)
const rpeToRir = (rpe) => 10 - rpe;
const rirToRpe = (rir) => 10 - rir;

// USER CONSTRAINTS (Explicitly requested)
// HFmrEF Note: Squats/Leg Press are struggle points.
const MAX_SETS = {
  squat: 4,
  bench: 5,
  deadlift: 5,
  accessory: 4
};

// Exercise Alternatives for Swapping
const ALTERNATIVES = {
  squat: ['Comp Squat', 'High Bar Squat', 'Safety Bar Squat', 'Pause Squat', 'Front Squat', 'Pin Squat'],
  bench: ['Comp Bench', 'Larsen Press', 'Spoto Press', 'Close Grip Bench', 'DB Bench', 'Pin Press'],
  deadlift: ['Comp Deadlift', 'Deficit Deadlift', 'Block Pull', 'Pause Deadlift', 'RDL'],
  accessory_legs: ['Leg Press', 'Hack Squat', 'Bulgarian Split Squat', 'Lunges', 'Leg Extension', 'Seated Leg Curl', 'Goblet Squat'],
  accessory_pull: ['Lat Pulldown', 'Seated Row', 'Pull Ups', 'Chest Supported Row', 'Face Pulls', 'DB Row'],
  accessory_push: ['Tricep Extension', 'Skullcrushers', 'Dips', 'Lateral Raise', 'OHP', 'Chest Fly', 'Pushups']
};

/**
 * PERIODIZATION LOGIC (Derived from Powerlifting_Prep_May9.docx & Scientific Principles)
 * * NOTE: Volume is tuned to "Intermediate" levels (3-4 sets max) to account for HFmrEF constraints.
 * RPE Targets are generally 7-8 to avoid failure (Dose-Response Principle).
 */

const PHASE_TEMPLATES = {
  PHASE_1: { // Hypertrophy & Work Capacity (Weeks 1-7)
    0: { name: 'Squat & Bench Vol', exercises: [ // Sunday
        { name: 'Low Bar Squat', type: 'squat', percent: 0.72, sets: 3, reps: 6, rpe: 7 },
        { name: 'Comp Bench', type: 'bench', percent: 0.76, sets: 4, reps: 6, rpe: 7 },
        // User Preference: Leg Press (Strong lift, keep volume moderate due to systemic cost)
        { name: 'Leg Press', type: 'accessory_legs', rpe: 8, sets: 3, reps: 10 },
        // Sequencing: Seated Leg Curl (No bending over required after Leg Press)
        { name: 'Seated Leg Curl', type: 'accessory_legs', rpe: 9, sets: 3, reps: 15 }
    ]},
    1: { name: 'Deadlift Var & Upper', exercises: [ // Tuesday
        { name: 'Deficit Deadlift', type: 'deadlift', percent: 0.75, sets: 3, reps: 5, rpe: 7 },
        // SWAPPED: Pin Press -> Larsen Press (Better for stability/hypertrophy)
        { name: 'Larsen Press', type: 'bench', percent: 0.75, sets: 3, reps: 6, rpe: 8 }, 
        { name: 'Lat Pulldown', type: 'accessory_pull', rpe: 9, sets: 3, reps: 12 },
        { name: 'Tricep Extension', type: 'accessory_push', rpe: 9, sets: 4, reps: 15 }
    ]},
    2: { name: 'Squat Var & Volume', exercises: [ // Wednesday
        { name: 'High Bar Squat', type: 'squat', percent: 0.68, sets: 3, reps: 8, rpe: 7 },
        { name: 'Comp Bench', type: 'bench', percent: 0.80, sets: 3, reps: 5, rpe: 8 },
        { name: 'Chest Fly', type: 'accessory_push', rpe: 9, sets: 3, reps: 15 },
        { name: 'DB Lateral Raise', type: 'accessory_push', rpe: 9, sets: 3, reps: 20 }
    ]},
    3: { name: 'Heavy DL & Acc', exercises: [ // Thursday
        { name: 'Comp Deadlift', type: 'deadlift', percent: 0.80, sets: 3, reps: 4, rpe: 8 },
        { name: 'Leg Extension', type: 'accessory_legs', rpe: 9, sets: 3, reps: 15 },
        { name: 'Bayesian Curl', type: 'accessory_pull', rpe: 9, sets: 3, reps: 12 }
    ]}
  },
  PHASE_2: { // Strength (Weeks 8-12)
    0: { name: 'Comp Squat Strength', exercises: [
        { name: 'Comp Squat', type: 'squat', percent: 0.82, sets: 3, reps: 4, rpe: 8 },
        { name: 'Comp Bench', type: 'bench', percent: 0.84, sets: 4, reps: 4, rpe: 8 },
        // Reduced to 2 sets for Phase 2 as intensity rises
        { name: 'Leg Press', type: 'accessory_legs', rpe: 8, sets: 2, reps: 8 }, 
        { name: 'Seated Leg Curl', type: 'accessory_legs', rpe: 9, sets: 3, reps: 12 }
    ]},
    1: { name: 'Paused DL & Acc', exercises: [
        { name: 'Paused Deadlift', type: 'deadlift', percent: 0.78, sets: 2, reps: 4, rpe: 7 },
        { name: 'Larsen Press', type: 'bench', percent: 0.82, sets: 3, reps: 4, rpe: 9 },
        { name: 'Chest Supported Row', type: 'accessory_pull', rpe: 9, sets: 3, reps: 10 }
    ]},
    2: { name: 'Pin Squat & Bench', exercises: [
        { name: 'Pin Squat', type: 'squat', percent: 0.78, sets: 3, reps: 4, rpe: 7 },
        { name: 'Comp Bench', type: 'bench', percent: 0.88, sets: 3, reps: 2, rpe: 8 },
        { name: 'DB Incline Press', type: 'accessory_push', rpe: 8, sets: 3, reps: 8 }
    ]},
    3: { name: 'Comp DL Strength', exercises: [
        { name: 'Comp Deadlift', type: 'deadlift', percent: 0.85, sets: 3, reps: 3, rpe: 8 },
        { name: 'Leg Press', type: 'accessory_legs', rpe: 8, sets: 2, reps: 8 } // Reduced due to HFmrEF struggle
    ]}
  },
  PHASE_3: { // Peaking (Weeks 13-20)
    0: { name: 'Squat/Bench Peak', exercises: [
        { name: 'Comp Squat', type: 'squat', percent: 0.90, sets: 3, reps: 2, rpe: 8.5 },
        { name: 'Comp Bench', type: 'bench', percent: 0.92, sets: 3, reps: 2, rpe: 9 }
    ]},
    1: { name: 'Light DL / Bench Vol', exercises: [
        { name: 'Comp Deadlift', type: 'deadlift', percent: 0.70, sets: 2, reps: 3, rpe: 6 },
        { name: 'Comp Bench', type: 'bench', percent: 0.82, sets: 3, reps: 4, rpe: 8 }
    ]},
    2: { name: 'Light Squat / Heavy Bench', exercises: [
        { name: 'Comp Squat', type: 'squat', percent: 0.70, sets: 3, reps: 3, rpe: 6 },
        { name: 'Comp Bench', type: 'bench', percent: 0.94, sets: 1, reps: 1, rpe: 9 } // Single
    ]},
    3: { name: 'Heavy Deadlift', exercises: [
        { name: 'Comp Deadlift', type: 'deadlift', percent: 0.90, sets: 1, reps: 2, rpe: 8.5 },
        { name: 'Assault Bike', type: 'accessory', sets: 4, reps: 0, note: "Easy Rounds" }
    ]}
  }
};

// Specific Week Overrides based on Doc
const WEEK_OVERRIDES = {
  // UPDATED: Fixed Week 0 intensityMod to 0.7 to ensure ~50% load (0.72 * 0.7 = 0.504)
  0: { title: "Groove / Recovery", phase: "Intro", volumeMod: 0.7, intensityMod: 0.7 }, 
  5: { title: "Exam Prep", label: "Reduced Volume", volumeMod: 0.6, intensityMod: 1.0 }, // Exam Week
  6: { title: "Overreach", label: "High Volume", volumeMod: 1.1, intensityMod: 1.0 }, // Overreach (Capped by MAX_SETS)
  7: { title: "Deload", label: "Recovery", volumeMod: 0.6, intensityMod: 0.85 }, // Deload
  9: { title: "Finals Week", label: "Reduced Volume", volumeMod: 0.6, intensityMod: 1.0 }, // Finals
  12: { // Spring Break Pivot (DB Work)
    title: "Spring Break Pivot",
    label: "Variation",
    template: {
      0: { name: 'DB Work', exercises: [ {name: 'Goblet Squat', type:'accessory_legs', sets:3, reps:12}, {name: 'DB Press', type:'accessory_push', sets:3, reps:10}, {name: 'DB Lunge', type:'accessory_legs', sets:3, reps:10} ] },
      1: { name: 'DB Pulls', exercises: [ {name: 'DB RDL', type:'deadlift', sets:3, reps:10}, {name: 'Pushups', type:'accessory_push', sets:3, reps:15, note:"Failure"}, {name: 'DB Row', type:'accessory_pull', sets:3, reps:12} ] },
      2: { name: 'Active Rest', exercises: [] },
      3: { name: 'Active Rest', exercises: [] }
    }
  },
  15: { title: "Exam Week", label: "Reduced Volume", volumeMod: 0.6, intensityMod: 1.0 }, // Exam
  17: { title: "Finals Week", label: "Reduced Volume", volumeMod: 0.6, intensityMod: 1.0 }, // Finals
  18: { // Intense Singles
    title: "Intense Class",
    label: "Singles",
    template: {
      0: { name: 'SBD Singles', exercises: [ {name: 'Comp Squat', type:'squat', percent:0.92, sets:3, reps:1}, {name: 'Comp Bench', type:'bench', percent:0.92, sets:3, reps:1} ] },
      1: { name: 'Rest', exercises: [] },
      2: { name: 'Bench Single', exercises: [ {name: 'Comp Bench', type:'bench', percent:0.94, sets:3, reps:1} ] },
      3: { name: 'Deadlift Single', exercises: [ {name: 'Comp Deadlift', type:'deadlift', percent:0.92, sets:2, reps:1} ] }
    }
  },
  19: { title: "Heavy Taper", label: "Taper", volumeMod: 0.4, intensityMod: 0.9 }, // Taper
  20: { // Competition Week
    title: "Competition Week",
    label: "Meet Day",
    template: {
      0: { name: 'Openers', exercises: [ {name: 'Comp Squat', type:'squat', percent:0.5, sets:3, reps:3}, {name: 'Comp Bench', type:'bench', percent:0.5, sets:3, reps:3}, {name: 'Comp Deadlift', type:'deadlift', percent:0.5, sets:3, reps:3} ] },
      2: { name: 'Mobility', exercises: [] },
      5: { name: 'MEET DAY', exercises: [ {name: 'Squat 1', sets:1, reps:1, rpe:10}, {name: 'Bench 1', sets:1, reps:1, rpe:10}, {name: 'Deadlift 1', sets:1, reps:1, rpe:10} ] }
    }
  }
};

/**
 * MAIN APP COMPONENT
 */
export default function PowerliftingApp() {
  // State
  const [users, setUsers] = useState([]);
  const [activeUserId, setActiveUserId] = useState(null);
  const [view, setView] = useState('login'); // login, onboarding, dashboard, checkin, workout, history
  const [activeUser, setActiveUser] = useState(null);
  
  // Workout State
  const [currentSession, setCurrentSession] = useState(null);
  const [checkinData, setCheckinData] = useState({ 
    sleep: 3, 
    stress: 3, 
    pain: 3, 
    food: 3, 
    soreness: 3, 
    inhibitedLifts: [] 
  });
  const [readinessScore, setReadinessScore] = useState(null);
  const [workoutLog, setWorkoutLog] = useState({});
  const [sessionRPE, setSessionRPE] = useState(null); // Internal Load Metric
  
  // UI State
  const [swapModalOpen, setSwapModalOpen] = useState(null); 
  const [geminiLoading, setGeminiLoading] = useState(false);
  const [geminiFeedback, setGeminiFeedback] = useState(null);

  // Load data on mount
  useEffect(() => {
    const savedUsers = JSON.parse(localStorage.getItem('pl_app_users') || '[]');
    setUsers(savedUsers);
  }, []);

  // Save users when updated
  useEffect(() => {
    if (users.length > 0) {
      localStorage.setItem('pl_app_users', JSON.stringify(users));
    }
  }, [users]);

  // Set active user object when ID changes
  useEffect(() => {
    if (activeUserId) {
      const user = users.find(u => u.id === activeUserId);
      setActiveUser(user);
      setGeminiFeedback(null); 
    }
  }, [activeUserId, users]);

  // --- LOGIC: DATE & WEEKS ---

  // Calculates the current "Program Week" (0-20) based on Comp Date
  const getProgramContext = () => {
    if (!activeUser || !activeUser.meetDate) return { week: 0, phaseName: "Onboarding" };
    
    // Assuming program is ~21 weeks long (Week 0 to Week 20)
    // 20 weeks * 7 days = 140 days
    const meetDate = new Date(activeUser.meetDate);
    const today = new Date();
    
    // Calculate difference in weeks
    const diffTime = meetDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
    const weeksOut = Math.ceil(diffDays / 7);
    
    // Program Week is roughly (20 - Weeks Out)
    let programWeek = 20 - weeksOut;
    
    // Bounds check
    if (programWeek < 0) programWeek = 0; // Too early, stick to week 0
    if (programWeek > 20) programWeek = 20; // Past meet or meet week

    let phaseName = "Unknown";
    if (programWeek === 0) phaseName = "Groove / Recovery";
    else if (programWeek <= 7) phaseName = "Phase 1: Hypertrophy";
    else if (programWeek <= 12) phaseName = "Phase 2: Strength";
    else phaseName = "Phase 3: Peaking";

    const special = WEEK_OVERRIDES[programWeek];
    if (special) phaseName = `${phaseName} (${special.title})`;

    return { week: programWeek, phaseName, weeksOut, special };
  };

  // --- ACTIONS ---

  const handleCreateUser = (name) => {
    const newUser = {
      id: generateId(),
      name,
      stats: { squat: 0, bench: 0, deadlift: 0 },
      goals: { squat: 0, bench: 0, deadlift: 0 },
      meetDate: '',
      history: [],
      trainingMaxes: { squat: 0, bench: 0, deadlift: 0 } 
    };
    setUsers([...users, newUser]);
    setActiveUserId(newUser.id);
    setView('onboarding');
  };

  const handleUpdateOnboarding = (data) => {
    const updatedUsers = users.map(u => {
      if (u.id === activeUserId) {
        return {
          ...u,
          stats: { squat: parseInt(data.sq), bench: parseInt(data.bp), deadlift: parseInt(data.dl) },
          trainingMaxes: { squat: parseInt(data.sq), bench: parseInt(data.bp), deadlift: parseInt(data.dl) },
          goals: { squat: parseInt(data.g_sq), bench: parseInt(data.g_bp), deadlift: parseInt(data.g_dl) },
          meetDate: data.date
        };
      }
      return u;
    });
    setUsers(updatedUsers);
    setView('dashboard');
  };

  const startWorkoutSession = () => {
    setCheckinData({ sleep: 3, stress: 3, pain: 3, food: 3, soreness: 3, inhibitedLifts: [] });
    setSessionRPE(null);
    setView('checkin');
  };

  const toggleInhibitedLift = (lift) => {
    const currentList = checkinData.inhibitedLifts || [];
    if (currentList.includes(lift)) {
      setCheckinData({ ...checkinData, inhibitedLifts: currentList.filter(l => l !== lift) });
    } else {
      setCheckinData({ ...checkinData, inhibitedLifts: [...currentList, lift] });
    }
  };

  const getTemplateForToday = (programWeek) => {
    const dayOfWeek = new Date().getDay(); // 0=Sun, 1=Mon, etc.
    // Map real days to template days (User schedule: Sun, Tue, Wed, Thu)
    
    let templateIdx = 0;
    if (dayOfWeek === 2) templateIdx = 1;
    if (dayOfWeek === 3) templateIdx = 2;
    if (dayOfWeek >= 4) templateIdx = 3;

    // 1. Check for Full Template Override (e.g. Pivot Week 12)
    const specialWeek = WEEK_OVERRIDES[programWeek];
    if (specialWeek && specialWeek.template) {
        return specialWeek.template[templateIdx] || specialWeek.template[0];
    }

    // 2. Select Phase Template
    let phaseTemplate = PHASE_TEMPLATES.PHASE_1;
    if (programWeek === 0) phaseTemplate = PHASE_TEMPLATES.PHASE_1; 
    else if (programWeek >= 1 && programWeek <= 7) phaseTemplate = PHASE_TEMPLATES.PHASE_1;
    else if (programWeek >= 8 && programWeek <= 12) phaseTemplate = PHASE_TEMPLATES.PHASE_2;
    else if (programWeek >= 13) phaseTemplate = PHASE_TEMPLATES.PHASE_3;

    return phaseTemplate[templateIdx] || phaseTemplate[0];
  };

  const processCheckin = () => {
    // 1. Calculate Readiness
    const score = parseInt(checkinData.sleep) + 
                  (6 - parseInt(checkinData.stress)) + 
                  (6 - parseInt(checkinData.pain)) + 
                  parseInt(checkinData.food) + 
                  (6 - parseInt(checkinData.soreness));
    const percentage = (score / 25); 
    setReadinessScore(percentage);
    
    // 2. Get Base Template for Current Phase/Week
    const { week, special } = getProgramContext();
    const template = getTemplateForToday(week);
    
    // 3. Apply Modifiers & Enforce Set Caps
    const optimizedExercises = template.exercises.map(ex => {
      let modSets = ex.sets;
      let modPercent = ex.percent || 0;
      let note = ex.note || "";

      // A. Special Week Modifiers (Exam, Deload, etc.)
      if (special) {
        if (special.volumeMod) modSets = Math.ceil(modSets * special.volumeMod);
        if (special.intensityMod) modPercent = modPercent * special.intensityMod;
        if (special.label) note = `${special.label} ${note}`;
      }

      // B. Global Fatigue (Daily Readiness) - Crucial for HFmrEF
      if (percentage < 0.6) {
        // Significant reduction if readiness is low
        modSets = Math.max(1, modSets - 1);
        if (modPercent > 0) modPercent *= 0.95; 
      }

      // C. Specific Inhibition (Soreness)
      const isSquatRelated = ex.type === 'squat' || ex.type === 'accessory_legs';
      const isBenchRelated = ex.type === 'bench' || ex.type === 'accessory_push';
      const isDeadliftRelated = ex.type === 'deadlift' || ex.type === 'accessory_pull';

      const isInhibited = 
        (isSquatRelated && checkinData.inhibitedLifts.includes('Squat')) ||
        (isBenchRelated && checkinData.inhibitedLifts.includes('Bench')) ||
        (isDeadliftRelated && checkinData.inhibitedLifts.includes('Deadlift'));

      if (isInhibited) {
        modSets = Math.max(1, modSets - 1); 
        if (modPercent > 0) modPercent *= 0.90; 
        note = `(Inhibited) ${note}`;
      }

      // D. User Constraints (Strict Caps)
      if (ex.type === 'squat' && modSets > MAX_SETS.squat) modSets = MAX_SETS.squat;
      if (ex.type === 'bench' && modSets > MAX_SETS.bench) modSets = MAX_SETS.bench;
      if (ex.type === 'deadlift' && modSets > MAX_SETS.deadlift) modSets = MAX_SETS.deadlift;
      
      // Specifically target Leg Press/Squat struggles
      if ((ex.name.includes("Leg Press") || ex.type === 'squat') && modSets > 3 && percentage < 0.7) {
          modSets = 3; // Conservative clamp for struggle points unless readiness is very high
      }

      // E. Intensity Floor Check (New Fix)
      // Ensure no main lift drops below 50% unless intentionally light (like Deload or Openers)
      if (['squat', 'bench', 'deadlift'].includes(ex.type)) {
          if (modPercent > 0 && modPercent < 0.50) modPercent = 0.50;
      }

      return { ...ex, sets: modSets, percent: modPercent, note };
    });

    setCurrentSession({
      date: new Date().toISOString(),
      templateName: `${template.name} (Wk ${week})`,
      exercises: optimizedExercises,
      readiness: percentage,
      checkin: checkinData
    });
    
    setWorkoutLog({});
    setView('workout');
  };

  const swapExercise = (exIndex, newName) => {
    const updatedExercises = [...currentSession.exercises];
    updatedExercises[exIndex] = { ...updatedExercises[exIndex], name: newName };
    setCurrentSession({ ...currentSession, exercises: updatedExercises });
    setSwapModalOpen(null);
  };

  const saveWorkout = () => {
    const sessionRecord = {
      id: generateId(),
      ...currentSession,
      logs: workoutLog,
      sessionRPE: sessionRPE // Track global fatigue
    };

    // Auto-Regulate Training Maxes (Progressive Individualization)
    let newTMs = { ...activeUser.trainingMaxes };
    
    // Principle: If Session RPE was Max (9-10), DO NOT INCREASE WEIGHTS regardless of specific lift performance.
    // This protects against Systemic Overload in HFmrEF.
    const isSystemicFatigueHigh = sessionRPE >= 9;

    currentSession.exercises.forEach((ex, idx) => {
      if (!ex.type || ex.type.includes('accessory')) return; 
      
      const logs = workoutLog[idx] || {};
      let totalRpe = 0;
      let count = 0;
      
      Object.values(logs).forEach(set => {
        if (set.rpe) {
          totalRpe += parseFloat(set.rpe);
          count++;
        } else if (set.rir) {
          totalRpe += rirToRpe(parseFloat(set.rir));
          count++;
        }
      });

      if (count > 0) {
        const avgRpe = totalRpe / count;
        const targetRpe = ex.rpe || 8;
        
        if (isSystemicFatigueHigh) {
            // Principle: Fatigue Management wins over Overload
             if (avgRpe > targetRpe) {
                newTMs[ex.type] = Math.floor(newTMs[ex.type] * 0.975); // Decrease
             }
             // Else Maintain
        } else {
            // Standard Progression
            // SQUAT/LEG PRESS SENSITIVITY: Slower progression because it's a "struggle" point
            const progressionThreshold = (ex.type === 'squat' || ex.name.includes("Leg Press")) ? targetRpe - 1.5 : targetRpe - 1;

            if (avgRpe < progressionThreshold) {
              newTMs[ex.type] = Math.ceil(newTMs[ex.type] * 1.025); 
            } else if (avgRpe > targetRpe + 1) {
              newTMs[ex.type] = Math.floor(newTMs[ex.type] * 0.975);
            }
        }
      }
    });

    const updatedUsers = users.map(u => {
      if (u.id === activeUserId) {
        return {
          ...u,
          history: [sessionRecord, ...u.history],
          trainingMaxes: newTMs
        };
      }
      return u;
    });
    setUsers(updatedUsers);
    setView('dashboard');
  };

  // --- GEMINI INTEGRATION ---
  
  const getGeminiAnalysis = async () => {
    if (!activeUser) return;
    setGeminiLoading(true);

    try {
      const historySummary = activeUser.history.slice(0, 3).map(h => 
        `Date: ${new Date(h.date).toDateString()}, Workout: ${h.templateName}, Readiness: ${(h.readiness*100).toFixed(0)}%, Session RPE: ${h.sessionRPE || 'N/A'}`
      ).join('\n');

      const { week, phaseName } = getProgramContext();

      // Updated Prompt with HFmrEF Context & Constraints
      const prompt = `
        You are an elite Powerlifting Coach familiar with clinical exercise physiology. 
        User Profile:
        Name: ${activeUser.name}
        Condition: HFmrEF (Heart Failure with mid-range Ejection Fraction). Recovery is limited.
        Constraints: Uses Leg Press (High Strength) but needs moderate volume to avoid systemic overload.
        Current Phase: ${phaseName} (Week ${week})
        Recent Training:
        ${historySummary}
        Current Maxes: Squat ${activeUser.trainingMaxes.squat}, Bench ${activeUser.trainingMaxes.bench}, Deadlift ${activeUser.trainingMaxes.deadlift}.
        
        Provide:
        1. A brief analysis of their consistency and fatigue management.
        2. Dynamic motivation.
        3. A reminder to prioritize RPE over weight if feeling systemic symptoms.
        Keep it concise, under 60 words. Speak like a coach.
      `;

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      });

      const data = await response.json();
      if (data.candidates && data.candidates[0].content) {
        setGeminiFeedback(data.candidates[0].content.parts[0].text);
      } else {
        setGeminiFeedback("Coach is out to lunch. Check your API key or connection.");
      }
    } catch (error) {
      console.error(error);
      setGeminiFeedback("Error connecting to AI Coach. Try again later.");
    }
    setGeminiLoading(false);
  };

  // --- RENDERERS ---

  if (view === 'login') {
    return (
      <div className="min-h-screen bg-slate-900 text-white p-6 flex flex-col justify-center max-w-md mx-auto">
        <div className="text-center mb-10">
          <Heart className="w-16 h-16 text-red-500 mx-auto mb-4 animate-pulse" />
          <h1 className="text-3xl font-bold">PowerCoach AI</h1>
          <p className="text-slate-400">HFmrEF Optimized & Scientific Principles</p>
        </div>

        <div className="space-y-4">
          {users.map(u => (
            <button
              key={u.id}
              onClick={() => { setActiveUserId(u.id); setView('dashboard'); }}
              className="w-full bg-slate-800 hover:bg-slate-700 p-4 rounded-xl flex items-center justify-between transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center font-bold">
                  {u.name[0]}
                </div>
                <span className="font-medium text-lg">{u.name}</span>
              </div>
              <ChevronRight className="text-slate-500" />
            </button>
          ))}
          
          <div className="pt-4 border-t border-slate-700">
            <h3 className="text-sm text-slate-400 mb-2">New User?</h3>
            <form 
              onSubmit={(e) => { e.preventDefault(); handleCreateUser(e.target.username.value); }}
              className="flex gap-2"
            >
              <input 
                name="username" 
                placeholder="Enter Name" 
                className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:border-blue-500"
                required
              />
              <button type="submit" className="bg-blue-600 px-6 py-2 rounded-lg font-bold">
                Add
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'onboarding') {
    return (
      <div className="min-h-screen bg-slate-900 text-white p-6 max-w-md mx-auto">
        <h2 className="text-2xl font-bold mb-6">Setup Profile</h2>
        <form onSubmit={(e) => {
          e.preventDefault();
          const formData = new FormData(e.target);
          handleUpdateOnboarding(Object.fromEntries(formData));
        }} className="space-y-6">
          
          <div className="space-y-4">
            <h3 className="text-blue-400 font-semibold uppercase text-sm tracking-wider">Current 1RMs (Lbs)</h3>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-xs mb-1 text-slate-400">Squat</label>
                <input name="sq" type="number" className="w-full bg-slate-800 p-3 rounded border border-slate-700" required />
              </div>
              <div>
                <label className="block text-xs mb-1 text-slate-400">Bench</label>
                <input name="bp" type="number" className="w-full bg-slate-800 p-3 rounded border border-slate-700" required />
              </div>
              <div>
                <label className="block text-xs mb-1 text-slate-400">Deadlift</label>
                <input name="dl" type="number" className="w-full bg-slate-800 p-3 rounded border border-slate-700" required />
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-green-400 font-semibold uppercase text-sm tracking-wider">Goal 1RMs (Lbs)</h3>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-xs mb-1 text-slate-400">Squat</label>
                <input name="g_sq" type="number" className="w-full bg-slate-800 p-3 rounded border border-slate-700" required />
              </div>
              <div>
                <label className="block text-xs mb-1 text-slate-400">Bench</label>
                <input name="g_bp" type="number" className="w-full bg-slate-800 p-3 rounded border border-slate-700" required />
              </div>
              <div>
                <label className="block text-xs mb-1 text-slate-400">Deadlift</label>
                <input name="g_dl" type="number" className="w-full bg-slate-800 p-3 rounded border border-slate-700" required />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-purple-400 font-semibold uppercase text-sm tracking-wider">Next Competition</h3>
            <input name="date" type="date" className="w-full bg-slate-800 p-3 rounded border border-slate-700" required />
          </div>

          <button type="submit" className="w-full bg-blue-600 py-4 rounded-xl font-bold text-lg mt-8">
            Initialize Program
          </button>
        </form>
      </div>
    );
  }

  if (view === 'dashboard') {
    const { phaseName, week, weeksOut } = getProgramContext();

    return (
      <div className="min-h-screen bg-slate-900 text-white pb-20 max-w-md mx-auto">
        {/* Header */}
        <div className="bg-slate-800 p-6 rounded-b-3xl shadow-lg mb-6">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h1 className="text-2xl font-bold">Hi, {activeUser.name}</h1>
              <p className="text-slate-400 text-sm">Priority: Recovery & Technique</p>
            </div>
            <button onClick={() => setView('login')} className="bg-slate-700 p-2 rounded-full">
              <LogOut size={18} />
            </button>
          </div>
          
          <div className="flex flex-col gap-2 bg-slate-900/50 p-4 rounded-xl border border-slate-700">
            <div className="flex justify-between items-center">
              <div>
                <div className="text-xs text-slate-400 uppercase tracking-wider mb-1">Current Block</div>
                <div className="text-blue-400 font-bold text-lg">{phaseName}</div>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-400 uppercase tracking-wider mb-1">Timeline</div>
                <div className="text-white font-bold text-lg">{weeksOut} Wks Out</div>
              </div>
            </div>
            <div className="w-full bg-slate-700 h-2 rounded-full mt-2">
                <div 
                    className="bg-blue-500 h-2 rounded-full transition-all duration-1000" 
                    style={{ width: `${(week / 20) * 100}%` }}
                ></div>
            </div>
            <div className="text-xs text-center text-slate-500 mt-1">Week {week} of 20</div>
          </div>
        </div>

        {/* Coach's Analysis (Gemini) */}
        <div className="px-6 mb-6">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
              <Sparkles size={14} className="text-yellow-400"/> Coach's Analysis
            </h3>
            <button 
              onClick={getGeminiAnalysis} 
              disabled={geminiLoading}
              className="text-xs bg-slate-800 hover:bg-slate-700 px-3 py-1 rounded-full border border-slate-600 transition-colors"
            >
              {geminiLoading ? 'Analyzing...' : 'Ask Coach'}
            </button>
          </div>
          
          {geminiFeedback ? (
            <div className="bg-slate-800 p-4 rounded-xl border border-blue-900/50 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-1 h-full bg-blue-500"></div>
              <p className="text-sm leading-relaxed text-slate-200 italic">"{geminiFeedback}"</p>
            </div>
          ) : (
            <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700/50 border-dashed text-center">
              <p className="text-xs text-slate-500">Tap "Ask Coach" for AI-driven insights on your recent training.</p>
            </div>
          )}
        </div>

        {/* Stats Summary */}
        <div className="px-6 mb-6">
          <h3 className="text-sm font-semibold text-slate-400 mb-3 uppercase tracking-wider">Estimated Maxes</h3>
          <div className="grid grid-cols-3 gap-3">
            {Object.entries(activeUser.trainingMaxes).map(([lift, weight]) => (
              <div key={lift} className="bg-slate-800 p-3 rounded-lg text-center border border-slate-700">
                <div className="text-xs text-slate-500 uppercase mb-1">{lift}</div>
                <div className="font-bold text-xl">{weight}</div>
                <div className="text-xs text-slate-600">{toKg(weight)} kg</div>
              </div>
            ))}
          </div>
        </div>

        {/* Main Action */}
        <div className="px-6">
          <button 
            onClick={startWorkoutSession}
            className="w-full bg-blue-600 hover:bg-blue-700 active:bg-blue-800 transition-colors p-6 rounded-2xl shadow-xl shadow-blue-900/20 flex items-center justify-between group"
          >
            <div className="text-left">
              <div className="text-blue-200 font-semibold mb-1">Start Session</div>
              <div className="text-2xl font-bold">Today's Workout</div>
            </div>
            <div className="bg-white/20 p-3 rounded-full group-hover:scale-110 transition-transform">
              <Dumbbell className="text-white" size={24} />
            </div>
          </button>
        </div>

        {/* Recent History */}
        <div className="px-6 mt-8">
          <h3 className="text-sm font-semibold text-slate-400 mb-3 uppercase tracking-wider">Recent Activity</h3>
          <div className="space-y-3">
            {activeUser.history.length === 0 ? (
              <div className="text-slate-600 italic text-sm">No workouts logged yet.</div>
            ) : (
              activeUser.history.slice(0, 3).map(session => (
                <div key={session.id} className="bg-slate-800 p-4 rounded-xl border border-slate-700 flex justify-between items-center">
                  <div>
                    <div className="font-bold">{session.templateName}</div>
                    <div className="text-xs text-slate-400">{new Date(session.date).toLocaleDateString()}</div>
                  </div>
                  <div className={`px-2 py-1 rounded text-xs font-bold ${session.readiness > 0.8 ? 'bg-green-900 text-green-200' : session.readiness < 0.6 ? 'bg-red-900 text-red-200' : 'bg-yellow-900 text-yellow-200'}`}>
                    {(session.readiness * 100).toFixed(0)}% Ready
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  if (view === 'checkin') {
    return (
      <div className="min-h-screen bg-slate-900 text-white p-6 max-w-md mx-auto">
        <button onClick={() => setView('dashboard')} className="text-slate-400 mb-6 flex items-center gap-1">
          <ChevronLeft size={16} /> Cancel
        </button>
        
        <h2 className="text-2xl font-bold mb-2">Daily Check-in</h2>
        <p className="text-slate-400 text-sm mb-8">
          Help the optimizer adjust your training volume based on your HFmrEF status and daily recovery.
        </p>

        <div className="space-y-8">
          {[
            { id: 'sleep', label: 'Sleep Quality', low: 'Poor', high: 'Great' },
            { id: 'stress', label: 'Stress Levels', low: 'Low', high: 'High', invert: true },
            { id: 'pain', label: 'Joint Pain', low: 'None', high: 'Severe', invert: true },
            { id: 'food', label: 'Nutrition', low: 'Poor', high: 'Perfect' },
            { id: 'soreness', label: 'Muscle Soreness', low: 'None', high: 'Severe', invert: true }
          ].map(item => (
            <div key={item.id}>
              <div className="flex justify-between mb-2">
                <label className="font-semibold">{item.label}</label>
                <span className="text-blue-400 font-bold">{checkinData[item.id]}/5</span>
              </div>
              <input 
                type="range" 
                min="1" max="5" 
                value={checkinData[item.id]} 
                onChange={(e) => setCheckinData({...checkinData, [item.id]: e.target.value})}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
              <div className="flex justify-between text-xs text-slate-500 mt-1">
                <span>{item.low}</span>
                <span>{item.high}</span>
              </div>
            </div>
          ))}

          {/* Soreness Inhibition Checkbox */}
          <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
            <div className="flex items-start gap-3 mb-3">
              <AlertTriangle className="text-yellow-500 shrink-0" size={20} />
              <div>
                <h4 className="font-bold text-sm">Inhibiting Soreness?</h4>
                <p className="text-xs text-slate-400 mt-1">Only select if soreness is actively preventing full range of motion or safety for a specific lift.</p>
              </div>
            </div>
            <div className="flex gap-2">
              {['Squat', 'Bench', 'Deadlift'].map(lift => {
                const isActive = (checkinData.inhibitedLifts || []).includes(lift);
                return (
                  <button
                    key={lift}
                    onClick={() => toggleInhibitedLift(lift)}
                    className={`flex-1 py-2 px-3 rounded-lg text-sm font-bold transition-colors ${
                      isActive 
                        ? 'bg-red-500/20 text-red-400 border border-red-500' 
                        : 'bg-slate-700 text-slate-400 border border-transparent hover:bg-slate-600'
                    }`}
                  >
                    {lift}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <button 
          onClick={processCheckin}
          className="w-full bg-blue-600 hover:bg-blue-700 py-4 rounded-xl font-bold text-lg mt-10 flex items-center justify-center gap-2"
        >
          <Activity size={20} />
          Optimize & Start Session
        </button>
      </div>
    );
  }

  if (view === 'workout') {
    return (
      <div className="min-h-screen bg-slate-900 text-white max-w-md mx-auto flex flex-col relative">
        {/* Swap Modal */}
        {swapModalOpen !== null && (
          <div className="absolute inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
            <div className="bg-slate-800 rounded-2xl w-full max-w-sm overflow-hidden border border-slate-700">
              <div className="p-4 border-b border-slate-700 flex justify-between items-center">
                <h3 className="font-bold">Swap Exercise</h3>
                <button onClick={() => setSwapModalOpen(null)}><X size={20}/></button>
              </div>
              <div className="max-h-[300px] overflow-y-auto">
                {ALTERNATIVES[currentSession.exercises[swapModalOpen].type]?.map((alt, i) => (
                  <button 
                    key={i} 
                    onClick={() => swapExercise(swapModalOpen, alt)}
                    className="w-full text-left p-4 hover:bg-slate-700 border-b border-slate-700/50 last:border-0"
                  >
                    {alt}
                  </button>
                )) || <div className="p-4 text-slate-500">No alternatives found.</div>}
              </div>
            </div>
          </div>
        )}

        {/* Top Bar */}
        <div className="p-4 bg-slate-800 border-b border-slate-700 sticky top-0 z-10 flex justify-between items-center">
          <div>
            <h2 className="font-bold truncate max-w-[200px]">{currentSession.templateName}</h2>
            <div className={`text-xs inline-flex items-center gap-1 ${currentSession.readiness < 0.6 ? 'text-red-400' : 'text-green-400'}`}>
              <Activity size={12} />
              Readiness: {(currentSession.readiness * 100).toFixed(0)}%
            </div>
          </div>
          <button 
            onClick={saveWorkout}
            disabled={!sessionRPE}
            className={`${!sessionRPE ? 'bg-slate-700 text-slate-500' : 'bg-green-600 hover:bg-green-700 text-white'} px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-colors`}
          >
            <Save size={16} /> Save
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 p-4 space-y-6 overflow-y-auto pb-24">
          
          {currentSession.readiness < 0.6 && (
            <div className="bg-red-900/30 border border-red-800 p-4 rounded-xl flex items-start gap-3">
              <AlertCircle className="text-red-400 shrink-0 mt-1" size={20} />
              <div className="text-sm">
                <strong className="block text-red-300 mb-1">High Fatigue Detected</strong>
                Volume reduced. Focus on perfect technique rather than heavy loads today. (Fatigue Management Principle)
              </div>
            </div>
          )}

          {currentSession.exercises.map((ex, exIdx) => {
            const trainingMax = activeUser.trainingMaxes[ex.type] || 0;
            const targetLoad = ex.percent ? Math.round(trainingMax * ex.percent / 5) * 5 : 0;
            
            return (
              <div key={exIdx} className="bg-slate-800 rounded-xl overflow-hidden border border-slate-700">
                <div className="p-4 bg-slate-800 border-b border-slate-700 flex justify-between items-center">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-lg">{ex.name}</h3>
                      <button onClick={() => setSwapModalOpen(exIdx)} className="text-blue-400 p-1 hover:bg-slate-700 rounded">
                        <RefreshCw size={14} />
                      </button>
                    </div>
                    <div className="text-xs text-slate-400">
                      Target: {ex.sets} sets x {ex.reps} reps 
                      {targetLoad > 0 && ` @ ${targetLoad} lbs`}
                      {ex.rpe && ` @ RPE ${ex.rpe}`}
                    </div>
                    {ex.note && (
                      <div className="text-xs text-yellow-400 mt-1 flex items-center gap-1">
                        <AlertTriangle size={12} /> {ex.note}
                      </div>
                    )}
                  </div>
                  {/* Visual indicator of exercise type */}
                  <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center">
                    <span className="text-xs font-bold text-slate-400">{ex.name[0]}</span>
                  </div>
                </div>

                <div className="p-2">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-slate-500 text-xs">
                        <th className="w-10 py-2">Set</th>
                        <th className="py-2">Lbs</th>
                        <th className="py-2">Reps</th>
                        <th className="py-2 w-20">RPE/RIR</th>
                        <th className="w-8"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({ length: ex.sets }).map((_, setIdx) => {
                        const log = (workoutLog[exIdx] && workoutLog[exIdx][setIdx]) || { load: targetLoad || '', reps: ex.reps || '', rpe: '', rir: '' };
                        
                        return (
                          <tr key={setIdx} className="border-t border-slate-700/50">
                            <td className="text-center py-3 font-medium text-slate-400">{setIdx + 1}</td>
                            <td className="px-1">
                              <input 
                                type="number" 
                                placeholder="Lbs"
                                value={log.load}
                                onChange={(e) => {
                                  const newVal = e.target.value;
                                  setWorkoutLog({
                                    ...workoutLog,
                                    [exIdx]: {
                                      ...(workoutLog[exIdx] || {}),
                                      [setIdx]: { ...log, load: newVal }
                                    }
                                  });
                                }}
                                className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-center focus:border-blue-500 outline-none" 
                              />
                              {log.load && <div className="text-[10px] text-center text-slate-500 mt-1">{toKg(log.load)}kg</div>}
                            </td>
                            <td className="px-1">
                              <input 
                                type="number"
                                placeholder="Reps"
                                value={log.reps}
                                onChange={(e) => {
                                  const newVal = e.target.value;
                                  setWorkoutLog({
                                    ...workoutLog,
                                    [exIdx]: {
                                      ...(workoutLog[exIdx] || {}),
                                      [setIdx]: { ...log, reps: newVal }
                                    }
                                  });
                                }}
                                className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-center focus:border-blue-500 outline-none" 
                              />
                            </td>
                            <td className="px-1">
                              <div className="flex gap-1">
                                <input 
                                  type="number"
                                  placeholder="RPE"
                                  value={log.rpe}
                                  onChange={(e) => {
                                    const rpe = e.target.value;
                                    setWorkoutLog({
                                      ...workoutLog,
                                      [exIdx]: {
                                        ...(workoutLog[exIdx] || {}),
                                        [setIdx]: { ...log, rpe: rpe, rir: rpe ? rpeToRir(rpe) : '' }
                                      }
                                    });
                                  }}
                                  className="w-1/2 bg-slate-900 border border-slate-700 rounded p-2 text-center focus:border-blue-500 outline-none" 
                                />
                                <input 
                                  type="number"
                                  placeholder="RIR"
                                  value={log.rir}
                                  onChange={(e) => {
                                    const rir = e.target.value;
                                    setWorkoutLog({
                                      ...workoutLog,
                                      [exIdx]: {
                                        ...(workoutLog[exIdx] || {}),
                                        [setIdx]: { ...log, rir: rir, rpe: rir ? rirToRpe(rir) : '' }
                                      }
                                    });
                                  }}
                                  className="w-1/2 bg-slate-900 border border-slate-600 rounded p-2 text-center focus:border-blue-500 outline-none placeholder-slate-600" 
                                />
                              </div>
                            </td>
                            <td className="text-center">
                              <CheckCircle size={16} className={log.load && log.reps ? "text-green-500" : "text-slate-700"} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}

          {/* Session RPE Input */}
          <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 mt-6">
            <h3 className="font-bold mb-2">Session RPE (Internal Load)</h3>
            <p className="text-xs text-slate-400 mb-3">How hard was this session globally? (1=Easy, 10=Max Effort)</p>
            <div className="flex justify-between gap-1">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(val => (
                <button
                  key={val}
                  onClick={() => setSessionRPE(val)}
                  className={`flex-1 aspect-square rounded-lg font-bold text-sm transition-all ${
                    sessionRPE === val 
                      ? 'bg-blue-600 text-white scale-110' 
                      : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
          </div>

        </div>
      </div>
    );
  }

  return <div>Loading...</div>;
}