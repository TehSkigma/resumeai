import { useState, useEffect, useCallback } from "react";

const VENMO = "moonlyte95";
const PRICE = "$14.99";
const SB_URL = "https://mcfttpzqseboaxmexezw.supabase.co";
const SB_KEY = "sb_publishable_NUqLFjxXAZIkglxx-ilBGw_YhsU82pS";

// Pro codes — DM these to customers after seeing their Venmo payment
const PRO_CODES = [
  "RAI-5507E0F5","RAI-B3F88E76","RAI-BA97EC89","RAI-DF9B093C",
  "RAI-05FA8A8F","RAI-DDED7A41","RAI-C1BE71C3","RAI-2AC05C39",
  "RAI-C5BC5D93","RAI-A3146947","RAI-FDD3AA86","RAI-C6C59A7F",
  "RAI-1DFD54E1","RAI-2030B7D4","RAI-24FA2C8F","RAI-808D5B15",
  "RAI-253D147F","RAI-5CECC370","RAI-4EC8A29D","RAI-2FD3C88A",
];

// ── SUPABASE HELPERS ──────────────────────────────────────────────────────────
const sb = {
  async req(path, opts={}) {
    const res = await fetch(SB_URL + path, {
      ...opts,
      headers: {
        "Content-Type": "application/json",
        "apikey": SB_KEY,
        "Authorization": "Bearer " + SB_KEY,
        ...(opts.headers||{}),
      },
    });
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch {}
    if (!res.ok) throw new Error((data?.message || data?.error_description || text || "Request failed"));
    return data;
  },

  async signUp(email, password) {
    return this.req("/auth/v1/signup", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  async signIn(email, password) {
    return this.req("/auth/v1/token?grant_type=password", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  async getUser(token) {
    return this.req("/auth/v1/user", {
      headers: { "Authorization": "Bearer " + token },
    });
  },

  async getProfile(email, token) {
    const data = await this.req("/rest/v1/profiles?email=eq." + encodeURIComponent(email) + "&select=*", {
      headers: { "Authorization": "Bearer " + token },
    });
    return Array.isArray(data) ? data[0] : null;
  },

  async upsertProfile(email, token, extra={}) {
    return this.req("/rest/v1/profiles", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + token,
        "Prefer": "resolution=merge-duplicates",
        "on-conflict": "email",
      },
      body: JSON.stringify({ email, ...extra }),
    });
  },

  async setPro(email, token) {
    return this.req("/rest/v1/profiles?email=eq." + encodeURIComponent(email), {
      method: "PATCH",
      headers: { "Authorization": "Bearer " + token },
      body: JSON.stringify({ is_pro: true }),
    });
  },
};

// ── USE CASES ─────────────────────────────────────────────────────────────────
const USE_CASES = [
  { id:"job",         emoji:"💼", label:"Job application",       color:"#4F7FFF" },
  { id:"college",     emoji:"🎓", label:"College application",   color:"#7C3AED" },
  { id:"internship",  emoji:"🏢", label:"Internship",            color:"#059669" },
  { id:"coverletter", emoji:"✉️",  label:"Cover letter",          color:"#0891B2" },
  { id:"linkedin",    emoji:"🔗", label:"LinkedIn profile",      color:"#0077B5" },
  { id:"grad",        emoji:"📚", label:"Grad school",           color:"#D97706" },
  { id:"scholarship", emoji:"🏆", label:"Scholarship",           color:"#DC2626" },
  { id:"executive",   emoji:"👔", label:"Executive / C-suite",   color:"#1F2937" },
  { id:"creative",    emoji:"🎨", label:"Creative fields",       color:"#BE185D" },
  { id:"medical",     emoji:"🏥", label:"Medical / healthcare",  color:"#059669" },
  { id:"legal",       emoji:"⚖️",  label:"Legal career",          color:"#374151" },
  { id:"teacher",     emoji:"📖", label:"Teaching / education",  color:"#D97706" },
  { id:"military",    emoji:"🎖️",  label:"Military service",      color:"#374151" },
  { id:"sports",      emoji:"⚽", label:"Sports recruiting",     color:"#0891B2" },
  { id:"acting",      emoji:"🎭", label:"Acting / modeling",     color:"#BE185D" },
  { id:"freelance",   emoji:"💻", label:"Freelance / gig",       color:"#7C3AED" },
  { id:"volunteer",   emoji:"🤝", label:"Volunteer / nonprofit", color:"#059669" },
  { id:"transfer",    emoji:"🔄", label:"College transfer",      color:"#4F7FFF" },
  { id:"interview",   emoji:"🎯", label:"Interview prep",        color:"#DC2626" },
  { id:"other",       emoji:"✦",  label:"Something else",        color:"#6B7280" },
];

function getCtx(id) {
  const m = {
    job:{ docName:"professional resume", system:"You are an elite resume writer. Write ATS-optimized resumes with strong action verbs and quantified metrics. Use ALL CAPS section headers. No markdown.", tab1:"Job description to match", ph1:"Paste the full job posting here...\n\nWe are looking for a Senior Software Engineer to join our platform team. You will design scalable microservices, collaborate with product managers, and mentor junior engineers...", tab1bg:"Your background (optional)", phbg:"5 years backend engineering at fintech startups. Expert in Node.js, Python, PostgreSQL. Led a team of 4...", tab2:"Paste your current resume", ph2:"John Smith\njohn@email.com\n\nSoftware Engineer at Acme Corp (2020-2023)\n- Worked on the backend\n- Helped with database stuff\n- Attended meetings...", expL:"Work experience", expPh:"Senior Engineer at Stripe (2021-now): built fraud detection, reduced chargebacks 40%\nEngineer at Shopify (2018-2021): led checkout project, 2x faster load times...", eduL:"Education", eduPh:"BS Computer Science, Stanford, 2018", titL:"Target job title", titPh:"Senior Software Engineer", scores:[["98","ATS Score"],["A+","Format"],["Strong","Keywords"],["Pro","Tone"]], msg1:(t,b)=>"Write a complete professional resume tailored for this job:\n\n"+t+"\n\nCandidate background:\n"+b+"\n\nMake it ATS-optimized with strong metrics and action verbs.", msg2:(e,t)=>"Dramatically improve this resume. Add metrics, power verbs, better structure:\n\n"+e+"\n\nJob context: "+t, msg3:(d)=>"Write a complete professional resume:\n\nName: "+d.name+" | Email: "+d.email+" | Phone: "+d.phone+" | Location: "+d.location+"\nTarget Role: "+d.title+"\nExperience: "+d.exp+"\nEducation: "+d.edu+"\nSkills: "+d.skills+"\nAbout: "+d.summary },
    college:{ docName:"college application", system:"You are an elite college admissions counselor. Write personal statements with compelling hooks, activity lists with punchy descriptions, and college resumes. Be specific, authentic, and memorable. Use ALL CAPS section headers.", tab1:"College name + essay prompt", ph1:"College: MIT\nEssay prompt: Describe a challenge you have overcome (650 words)\nWhat they value: innovation, hands-on problem solving, intellectual curiosity", tab1bg:"About you", phbg:"First-gen student from Miami. Founded coding club (40 members). Robotics captain, 2nd at state. 3.9 GPA, SAT 1480...", tab2:"Paste your draft essay", ph2:"Growing up, I always loved math. In 9th grade I joined the math team and we did pretty well. I also like robotics. I think these experiences prepared me for college...", expL:"Extracurriculars + achievements", expPh:"Robotics captain (3 years) — 2nd at state\nFounded coding club, 40+ members\nVolunteer math tutor (2 years)\nAP Scholar with Distinction", eduL:"GPA, test scores + school", eduPh:"GPA: 3.9 unweighted, SAT: 1480 — Lincoln High School, Miami FL, Class of 2025", titL:"Intended major + target schools", titPh:"Computer Science — MIT, Stanford, Carnegie Mellon", scores:[["98","Match Score"],["A+","Essay Quality"],["Strong","Uniqueness"],["Pro","Voice"]], msg1:(t,b)=>"Write a complete college application package for:\n\n"+t+"\n\nAbout the student:\n"+b+"\n\nCreate: (1) Compelling personal statement, (2) Activity list, (3) College resume.", msg2:(e,t)=>"Dramatically improve this college essay. Add vivid details, stronger hook, better narrative arc:\n\nCollege/Prompt: "+t+"\n\nDraft:\n"+e, msg3:(d)=>"Write a complete college application:\n\nName: "+d.name+" | Location: "+d.location+"\nIntended Major / Schools: "+d.title+"\nActivities: "+d.exp+"\nAcademics: "+d.edu+"\nSkills: "+d.skills+"\nAbout: "+d.summary+"\n\nCreate: (1) Personal statement (650 words), (2) Activity list, (3) College resume." },
    internship:{ docName:"internship resume", system:"You are an expert at writing internship resumes for college students. Make limited experience look impressive by focusing on projects, coursework, clubs, and transferable skills. Use ALL CAPS section headers.", tab1:"Internship posting to match", ph1:"Company: Google\nRole: Software Engineering Intern (Summer 2025)\n\nLooking for students with strong CS fundamentals and passion for building at scale...", tab1bg:"Your background", phbg:"Sophomore CS major at UCLA, 3.7 GPA. Two personal projects. In ACM and HackLA clubs. No prior internship experience...", tab2:"Paste your current resume", ph2:"Jane Doe | CS major at UCLA | jane@ucla.edu\n\nProjects:\n- Built a website for fun\n- Made a simple app\n\nEducation:\n- UCLA, Computer Science, Expected 2026", expL:"Projects, clubs + any experience", expPh:"Built full-stack web app with 200 users\nACM club member (1 year)\nTA for Intro to CS (1 semester)\nHackathon: 2nd place at HackLA 2024", eduL:"School, major, GPA", eduPh:"UCLA, Computer Science, Expected May 2026, GPA: 3.7", titL:"Target internship / company", titPh:"Software Engineering Intern — Google, Meta, or any top tech company", scores:[["98","ATS Score"],["A+","Format"],["Strong","Projects"],["Pro","Impact"]], msg1:(t,b)=>"Write a strong internship resume for a college student targeting:\n\n"+t+"\n\nStudent background:\n"+b+"\n\nMake limited experience look impressive. Focus on projects, coursework, and potential.", msg2:(e,t)=>"Improve this internship resume. Make it more impressive and highlight the student's potential:\n\n"+e+"\n\nTarget: "+t, msg3:(d)=>"Write a complete internship resume:\n\nName: "+d.name+" | Email: "+d.email+" | Phone: "+d.phone+"\nTarget Internship: "+d.title+"\nEducation: "+d.edu+"\nProjects + Experience: "+d.exp+"\nSkills: "+d.skills+"\nAbout: "+d.summary },
    coverletter:{ docName:"cover letter", system:"You are an expert cover letter writer. Write personal, specific, compelling letters — not generic templates. Open with a strong hook, show genuine enthusiasm, tell 1-2 achievement stories, keep it under 4 paragraphs, close with confidence. Output clean prose — no ALL CAPS headers.", tab1:"Job + company you are applying to", ph1:"Company: Stripe\nRole: Senior Product Manager\nWhat I love about them: building financial infrastructure, mission-driven, moves fast", tab1bg:"Your background + best achievement", phbg:"5 years in product at fintech. Led checkout redesign that increased conversion 22% and added $8M ARR. Passionate about developer tools...", tab2:"Paste your existing cover letter", ph2:"Dear Hiring Manager,\n\nI am writing to apply for the Product Manager position at Stripe. I have 5 years of experience and I believe I would be a great fit. I am a hard worker who is passionate about technology...", expL:"Your top 2-3 achievements", expPh:"Led checkout redesign: 22% conversion lift, $8M ARR\nBuilt fraud detection system: reduced chargebacks 40%\nGrew product team from 3 to 12 people", eduL:"Education", eduPh:"MBA, Wharton, 2019 | BS CS, UC Berkeley, 2015", titL:"Role + company applying to", titPh:"Senior Product Manager at Stripe", scores:[["A+","Hook"],["Strong","Story"],["98","Fit"],["Pro","Tone"]], msg1:(t,b)=>"Write a compelling personalized cover letter for:\n\nRole + Company: "+t+"\n\nCandidate background:\n"+b+"\n\nStrong hook, 1-2 key achievements, confident close. Max 4 paragraphs. No generic phrases.", msg2:(e,t)=>"Rewrite this cover letter. Remove all generic phrases, add a strong hook, make it specific to the company:\n\nJob context: "+t+"\n\nExisting:\n"+e, msg3:(d)=>"Write a compelling cover letter:\n\nName: "+d.name+" | Email: "+d.email+"\nApplying to: "+d.title+"\nTop achievements: "+d.exp+"\nEducation: "+d.edu+"\nBackground: "+d.summary+"\n\nStrong hook, specific achievements, confident close. No filler." },
    linkedin:{ docName:"LinkedIn profile", system:"You are an expert at writing LinkedIn profiles that attract recruiters. Write magnetic headlines, compelling About sections in first person, and experience descriptions optimized for search. Output with section headers like HEADLINE, ABOUT, EXPERIENCE.", tab1:"Current role + target opportunities", ph1:"Current: Senior Engineer at Stripe\nLooking for: Staff/Principal roles at growth-stage startups or FAANG\nWant to highlight: ML infrastructure work and team leadership", tab1bg:"Your career story", phbg:"8 years engineering, last 3 at Stripe building ML infrastructure. Before that: 2 startups (one exit). Strong in Python, distributed systems, MLOps. Led a team of 6...", tab2:"Paste your current LinkedIn About section", ph2:"I am a software engineer with 8 years of experience. I have worked at various companies and have expertise in Python and machine learning. I am passionate about technology...", expL:"Work history + key achievements", expPh:"Senior Engineer, Stripe (2021-now): built ML feature platform used by 50+ internal teams\nEngineer, Scale AI (2019-2021): led data pipeline processing 10M+ annotations/day\nCo-founder, Acme (2017-2019): built and sold B2B SaaS, $2M ARR at exit", eduL:"Education", eduPh:"MS Computer Science, Stanford, 2017 | BS CS, UCLA, 2015", titL:"Target role + what you want to be known for", titPh:"ML Infrastructure Engineer targeting Staff/Principal roles", scores:[["98","SEO Score"],["A+","Headline"],["Strong","About"],["Pro","Story"]], msg1:(t,b)=>"Write a complete optimized LinkedIn profile for:\n\n"+t+"\n\nCareer background:\n"+b+"\n\nCreate: (1) Magnetic headline under 220 chars, (2) Compelling About section in first person 300-500 words, (3) Optimized experience descriptions for top 3 roles.", msg2:(e,t)=>"Improve this LinkedIn profile. Make the headline magnetic, the About section compelling and story-driven:\n\nTarget: "+t+"\n\nExisting:\n"+e, msg3:(d)=>"Write a complete LinkedIn profile:\n\nName: "+d.name+"\nTarget: "+d.title+"\nWork History: "+d.exp+"\nEducation: "+d.edu+"\nSkills: "+d.skills+"\nBackground: "+d.summary+"\n\nCreate: (1) Magnetic headline, (2) Compelling About section, (3) Experience descriptions." },
    grad:{ docName:"grad school application", system:"You are an expert at graduate school applications — PhD, MBA, law school, medical school, and masters programs. Write compelling statements of purpose, research statements, and academic CVs. Show intellectual passion, research fit, and rigor. Use ALL CAPS section headers.", tab1:"Program + essay prompt", ph1:"Program: MIT PhD in Computer Science\nFocus: Machine Learning and NLP\nPrompt: Describe your research experience and why you want a PhD at MIT (1000 words)\nProfessors of interest: Prof. Regina Barzilay", tab1bg:"Your academic background", phbg:"BS CS from UMich, 3.9 GPA. Published one paper at ACL workshop. Two summers of research on transformer models. GRE: 170Q/165V...", tab2:"Paste your draft statement of purpose", ph2:"I am applying to the PhD program at MIT because I have always been interested in machine learning. During my undergraduate studies I took several relevant courses...", expL:"Research + academic experience", expPh:"Research assistant, NLP lab (2 years): co-authored ACL workshop paper\nIntern, Google Research (Summer 2024): worked on large language models\nTA for Machine Learning course (2 semesters)", eduL:"Undergrad education + GPA + GRE", eduPh:"BS Computer Science, University of Michigan, May 2024, GPA: 3.9, GRE: 170Q/165V", titL:"Target program + degree", titPh:"PhD in Computer Science — MIT, Stanford, CMU (focus: machine learning)", scores:[["98","Fit Score"],["A+","SOP Quality"],["Strong","Research"],["Pro","Clarity"]], msg1:(t,b)=>"Write a complete grad school application for:\n\n"+t+"\n\nApplicant background:\n"+b+"\n\nCreate: (1) Compelling statement of purpose, (2) Academic CV, (3) Research statement. Show intellectual passion, research fit, and rigor.", msg2:(e,t)=>"Improve this statement of purpose. Make it more specific, compelling, and show clear research fit:\n\nProgram: "+t+"\n\nDraft:\n"+e, msg3:(d)=>"Write a complete grad school application:\n\nName: "+d.name+" | Email: "+d.email+"\nTarget Program: "+d.title+"\nEducation: "+d.edu+"\nResearch + Experience: "+d.exp+"\nSkills: "+d.skills+"\nBackground: "+d.summary+"\n\nCreate: (1) Statement of purpose (1000 words), (2) Academic CV." },
    scholarship:{ docName:"scholarship application", system:"You are an expert at writing scholarship applications that win competitive awards. Write essays that are personal, powerful, and specific. Tell a student's story in a way that makes judges remember them. Highlight leadership, community impact, and academic excellence. Use ALL CAPS section headers.", tab1:"Scholarship name + essay prompt", ph1:"Scholarship: Gates Scholarship\nEssay prompt: Describe how you have demonstrated leadership in your community (500 words)\nEligibility: First-gen, low-income, minority students with strong academic records", tab1bg:"About you", phbg:"First-gen Latina student from the Bronx. Student council president. Founded tutoring program helping 50+ students pass state exams. 4.0 GPA, SAT 1550...", tab2:"Paste your draft essay", ph2:"I believe that leadership means helping others. As student council president, I organized several events. I also started a tutoring program because I wanted to help students who were struggling...", expL:"Leadership + community impact", expPh:"Student council president (2 years)\nFounded free tutoring program — helped 50+ students pass Regents exams\nVolunteer at local food bank (3 years, 200+ hours)\nMentor for younger students in AVID program", eduL:"GPA, test scores + school", eduPh:"GPA: 4.0 weighted, SAT: 1550 — Monroe High School, Bronx NY, Class of 2025", titL:"Scholarship name + amount", titPh:"Gates Scholarship — full ride through college", scores:[["98","Impact Score"],["A+","Narrative"],["Strong","Leadership"],["Pro","Authenticity"]], msg1:(t,b)=>"Write a compelling scholarship application for:\n\n"+t+"\n\nAbout the student:\n"+b+"\n\nCreate: (1) Powerful essay addressing their prompt, (2) Leadership and activities list. Make it personal, specific, and memorable to judges.", msg2:(e,t)=>"Dramatically improve this scholarship essay. Make it more personal, specific, and powerful:\n\nScholarship: "+t+"\n\nDraft:\n"+e, msg3:(d)=>"Write a complete scholarship application:\n\nName: "+d.name+" | Location: "+d.location+"\nScholarship: "+d.title+"\nLeadership + Community: "+d.exp+"\nAcademics: "+d.edu+"\nAbout me: "+d.summary+"\n\nCreate: (1) Scholarship essay (500 words), (2) Leadership and activities list." },
    executive:{ docName:"executive resume", system:"You are an elite executive resume writer specializing in C-suite, VP, Director, and senior leadership roles. Lead with a powerful executive summary, quantify P&L responsibility and headcount, show strategic impact not tactical execution. Two pages maximum. Use ALL CAPS section headers.", tab1:"Target role + company type", ph1:"Target: Chief Product Officer at Series B-D fintech or enterprise SaaS\nCurrent TC: $450K, looking for $500K+\nBoard experience: yes (2 companies)", tab1bg:"Executive background", phbg:"20 years in product and engineering leadership. VP Product at Databricks, 180-person org, $500M ARR P&L. Previous: CPO at startup acquired by Salesforce...", tab2:"Paste your current executive resume", ph2:"Jane Smith\nVP of Product | jane@email.com\n\nExperience:\nVP Product, Databricks (2019-present)\n- Managed product team\n- Launched several products\n- Worked with engineering and design...", expL:"Leadership history + P&L scope", expPh:"VP Product, Databricks (2020-now): 180-person org, $500M ARR, grew from $120M to $500M\nCPO, CloudCo (2016-2020): built product org 0 to 60, led acquisition by Salesforce for $340M", eduL:"Education + board / advisory roles", eduPh:"MBA, Harvard Business School, 2013 | BS Engineering, MIT, 2009 | Board: FinTech startup (2021-present)", titL:"Target title + org size", titPh:"Chief Product Officer — $100M-$1B revenue company", scores:[["98","Executive"],["A+","Impact"],["$500M","Scope"],["Pro","Format"]], msg1:(t,b)=>"Write a powerful executive resume for a senior leader targeting:\n\n"+t+"\n\nExecutive background:\n"+b+"\n\nEvery bullet must show strategic leadership at scale — P&L, headcount, revenue impact.", msg2:(e,t)=>"Elevate this executive resume. Make every bullet show strategic impact at scale. Remove tactical language:\n\n"+e+"\n\nTarget: "+t, msg3:(d)=>"Write a complete executive resume:\n\nName: "+d.name+" | Email: "+d.email+" | Location: "+d.location+"\nTarget Role: "+d.title+"\nLeadership History: "+d.exp+"\nEducation + Board Roles: "+d.edu+"\nCore Competencies: "+d.skills+"\nBackground: "+d.summary },
    creative:{ docName:"creative resume", system:"You are an expert at writing resumes for creative professionals — designers, writers, photographers, filmmakers, UX/UI designers, brand strategists, content creators. Show personality AND professionalism. Write bio statements that capture creative voice, portfolio descriptions that sell the work. Use ALL CAPS section headers.", tab1:"Role + studio / agency target", ph1:"Target: Senior UX Designer at a product-led B2B SaaS company\nOr: Staff Writer at The New York Times\nOr: Creative Director at a boutique brand agency in NYC", tab1bg:"Your creative background", phbg:"7 years UX design, currently at Airbnb. Led design for host onboarding flow (3M+ hosts). Strong in Figma, user research, systems design. MFA Design from RISD...", tab2:"Paste your current resume or bio", ph2:"Sarah Chen | UX Designer\nsarah@design.com | portfolio.sarah.com\n\nI am a designer with 7 years of experience. I work in Figma and love creating user-centered designs...", expL:"Projects, clients + creative credits", expPh:"Lead UX Designer, Airbnb (2020-now): redesigned host onboarding, 3M+ hosts, 18% activation improvement\nSenior Designer, Figma (2018-2020): designed collaboration features used by 5M+ designers\nFreelance: Spotify, Nike, Warby Parker brand identities", eduL:"Education + awards + exhibitions", eduPh:"MFA Graphic Design, RISD, 2018 | AIGA Award 2022 | Featured: Communication Arts, HOW Magazine", titL:"Your creative specialty + target", titPh:"Senior UX Designer / Design Lead — product-focused tech company", scores:[["A+","Personality"],["Strong","Portfolio"],["98","Fit"],["Pro","Format"]], msg1:(t,b)=>"Write a compelling creative professional resume for:\n\n"+t+"\n\nCreative background:\n"+b+"\n\nCapture both personality and professionalism. Strong creative bio, project credits with context and impact.", msg2:(e,t)=>"Transform this creative resume. Add personality, make project descriptions sell the work:\n\n"+e+"\n\nTarget: "+t, msg3:(d)=>"Write a complete creative professional resume:\n\nName: "+d.name+" | Email: "+d.email+"\nSpecialty + Target: "+d.title+"\nProjects + Clients: "+d.exp+"\nEducation + Awards: "+d.edu+"\nSkills + Tools: "+d.skills+"\nBackground: "+d.summary },
    medical:{ docName:"medical CV", system:"You are an expert at writing medical CVs for physicians, nurses, dentists, pharmacists, PAs, NPs, medical students, and residents. Include clinical rotations, residencies, fellowships, board certifications, publications, research, and presentations. Use proper medical CV formatting. Use ALL CAPS section headers.", tab1:"Position / program / hospital", ph1:"Applying to: Internal Medicine Residency — Johns Hopkins\nOr: NP position at Cleveland Clinic, outpatient primary care\nOr: Attending Physician, Emergency Medicine, NYC metro area", tab1bg:"Medical background", phbg:"MD candidate, Johns Hopkins, Class of 2025. Step 1: 248, Step 2 CK: 261. Rotations in IM, surgery, pediatrics, psych. Research: 2 publications in NEJM...", tab2:"Paste your current CV", ph2:"Jane Smith, MD\njane@hopkinsmedicine.org\n\nEducation:\nMD, Johns Hopkins School of Medicine (expected 2025)\nBS Biology, Johns Hopkins University (2021)\n\nResearch:\nResearch assistant in Dr. Smith lab...", expL:"Clinical experience + research + publications", expPh:"Clinical: Internal Medicine (8 weeks, Johns Hopkins Hospital), Surgery (6 weeks)\nResearch: 2 first-author publications in NEJM; focus: cardiovascular disease outcomes\nPresentations: AHA Annual Scientific Sessions 2024\nProcedures: LP, central line, intubation (supervised)", eduL:"Medical education + board scores", eduPh:"MD, Johns Hopkins School of Medicine, Expected May 2025 | USMLE Step 1: 248, Step 2 CK: 261 | BS Biology, Johns Hopkins, 2021, GPA: 3.96", titL:"Target specialty + setting", titPh:"Internal Medicine Residency — academic medical center", scores:[["248","Step Score"],["A+","Research"],["Strong","Clinical"],["Pro","Format"]], msg1:(t,b)=>"Write a complete medical CV for:\n\n"+t+"\n\nMedical background:\n"+b+"\n\nUse proper medical CV formatting. Include all relevant clinical experience, research, publications, and certifications.", msg2:(e,t)=>"Improve this medical CV. Strengthen the research section, add more clinical detail:\n\n"+e+"\n\nTarget: "+t, msg3:(d)=>"Write a complete medical CV:\n\nName: "+d.name+" | Email: "+d.email+"\nTarget: "+d.title+"\nClinical + Research Experience: "+d.exp+"\nEducation + Scores: "+d.edu+"\nSkills + Certifications: "+d.skills+"\nBackground: "+d.summary },
    legal:{ docName:"legal resume", system:"You are an expert at writing legal resumes for law students, associates, and attorneys targeting BigLaw firms, in-house positions, government roles, clerkships, and public interest organizations. GPA and class rank are prominent, Law Review is featured, BigLaw experience bullets focus on deal size. Use ALL CAPS section headers in standard legal resume format.", tab1:"Firm / position / clerkship target", ph1:"Target: Lateral associate at Sullivan and Cromwell, M&A/PE practice\nOr: Federal clerkship — SDNY or 2nd Circuit\nOr: In-house counsel at Series C fintech company", tab1bg:"Legal background", phbg:"3rd year associate at Latham and Watkins, M&A group. Yale Law JD, Class of 2022. Law Review. Clerked for Judge Torres (SDNY). 8 closed deals, largest was $4.2B PE buyout...", tab2:"Paste your current legal resume", ph2:"Sarah Chen\nLatham and Watkins LLP | sarah.chen@lw.com\n\nEXPERIENCE\nLatham and Watkins LLP, Associate (2023-present)\n- Worked on M&A transactions\n- Assisted senior partners with deal execution...", expL:"Legal experience + deal highlights", expPh:"Latham and Watkins, M&A Associate (2023-now): 8 closed transactions, $14B total deal value; led due diligence on $4.2B PE buyout\nClerkship: Hon. Analisa Torres, SDNY (2022-2023): drafted 40+ opinions\nLatham Summer Associate (2021): cross-border M&A and PE transactions", eduL:"Law school + undergrad + honors", eduPh:"JD, Yale Law School, 2022, GPA: 3.92, Rank: Top 5% | Yale Law Journal, Articles Editor | BA Economics, summa cum laude, Harvard, 2019", titL:"Target role + practice area", titPh:"M&A Associate — BigLaw lateral or in-house", scores:[["Top 5%","Class Rank"],["A+","Law Review"],["BigLaw","Experience"],["Pro","Format"]], msg1:(t,b)=>"Write a polished legal resume for:\n\n"+t+"\n\nLegal background:\n"+b+"\n\nUse strict legal resume formatting. Feature academic credentials prominently, quantify deal experience.", msg2:(e,t)=>"Sharpen this legal resume. Tighten every bullet, quantify deal experience:\n\n"+e+"\n\nTarget: "+t, msg3:(d)=>"Write a complete legal resume:\n\nName: "+d.name+" | Email: "+d.email+"\nTarget: "+d.title+"\nLegal Experience: "+d.exp+"\nEducation + Honors: "+d.edu+"\nBar Admissions + Skills: "+d.skills+"\nBackground: "+d.summary },
    teacher:{ docName:"teaching resume", system:"You are an expert at writing teaching resumes for K-12 teachers, higher education faculty, adjunct professors, tutors, school administrators, and instructional designers. Emphasize student outcome data, curriculum development, technology integration, and certifications. Use ALL CAPS section headers.", tab1:"School / district / position", ph1:"Target: High School AP Chemistry Teacher, Chicago Public Schools\nOr: Assistant Professor of English, community college\nOr: Special Education Coordinator, K-8 school, NYC DOE", tab1bg:"Teaching background", phbg:"8 years teaching AP Chemistry and honors Biology. 92% AP exam pass rate vs 65% national average. Developed district-wide lab safety curriculum. Illinois Professional Educator License...", tab2:"Paste your current teaching resume", ph2:"Jennifer Williams\njwilliams@gmail.com\n\nTeaching Experience:\nChemistry Teacher, Lincoln High School (2016-present)\n- Taught AP Chemistry and regular Chemistry\n- Prepared students for AP exams...", expL:"Teaching experience + student outcomes", expPh:"AP Chemistry Teacher, Lincoln HS (2016-now): 92% AP pass rate, 3x school Science Teacher of Year award\nDeveloped district lab safety curriculum (adopted across 12 schools)\nBiology Teacher, Jefferson MS (2014-2016): grew science club from 8 to 45 students", eduL:"Education + certifications + endorsements", eduPh:"MS Chemistry Education, Northwestern, 2014 | BS Chemistry, University of Illinois, 2012 | Illinois PEL: Chemistry (9-12), Biology (6-12)", titL:"Target subject + grade level", titPh:"AP Chemistry / Science Teacher — high school", scores:[["92%","AP Pass Rate"],["A+","Outcomes"],["Strong","Curriculum"],["Pro","Format"]], msg1:(t,b)=>"Write a strong teaching resume for:\n\n"+t+"\n\nTeaching background:\n"+b+"\n\nHighlight student outcomes with data, curriculum development, classroom management approach, and certifications.", msg2:(e,t)=>"Strengthen this teaching resume. Add student outcome data, sharpen experience bullets:\n\n"+e+"\n\nTarget: "+t, msg3:(d)=>"Write a complete teaching resume:\n\nName: "+d.name+" | Email: "+d.email+" | Location: "+d.location+"\nTarget Role: "+d.title+"\nTeaching Experience: "+d.exp+"\nEducation + Certifications: "+d.edu+"\nSkills + Tech: "+d.skills+"\nPhilosophy: "+d.summary },
    military:{ docName:"military resume", system:"You are an expert at writing military resumes and service academy applications. Translate military service into civilian-readable achievements. Highlight leadership, discipline, mission accomplishment, physical fitness, and service. Use ALL CAPS section headers.", tab1:"Branch / role / academy target", ph1:"Applying to: US Army, 68W Combat Medic\nOr: West Point Military Academy\nOr: Transitioning from military to civilian job at Lockheed Martin as Program Manager", tab1bg:"Your background", phbg:"Army Sergeant (E-5), 4 years service, two deployments to Afghanistan. Led a 12-man squad. Expert marksman. Combat lifesaver certified. Transitioning to civilian career...", tab2:"Paste your current resume", ph2:"John Williams | SSG | john.williams@email.mil\n\nService History:\n- US Army, 4 years\n- Squad leader\n- Two overseas deployments...", expL:"Service history + roles", expPh:"Staff Sergeant, US Army (2019-2023): led 12-person infantry squad, 2 deployments, zero casualties on watch\nCombat lifesaver certified\nExpert Marksmanship Badge\nPhysical Fitness score: 290/300", eduL:"Education + training + clearances", eduPh:"High School Diploma, Jefferson High, 2018 | Basic Combat Training | AIT: 11B Infantry | Secret Security Clearance", titL:"Target role / branch / academy", titPh:"Transitioning to Program Manager at defense contractor", scores:[["98","Fit Score"],["A+","Leadership"],["Strong","Discipline"],["Pro","Format"]], msg1:(t,b)=>"Write a complete military resume for:\n\n"+t+"\n\nCandidate background:\n"+b+"\n\nTranslate military experience into powerful language. Highlight leadership, mission accomplishment, and character.", msg2:(e,t)=>"Improve this military resume. Translate jargon to civilian language, add impact metrics:\n\n"+e+"\n\nTarget: "+t, msg3:(d)=>"Write a complete military resume:\n\nName: "+d.name+" | Email: "+d.email+" | Phone: "+d.phone+"\nTarget: "+d.title+"\nService History: "+d.exp+"\nEducation + Training: "+d.edu+"\nSkills + Clearances: "+d.skills+"\nBackground: "+d.summary },
    sports:{ docName:"sports recruiting profile", system:"You are an expert at writing college sports recruiting profiles and athletic resumes. Present athletic stats, achievements, and character in a way that gets coaches excited. Be concise, impressive, and show both athletic ability and coachability. Use ALL CAPS section headers.", tab1:"Target school / program", ph1:"Target: Duke University Women Soccer\nProgram details: D1, ACC conference, looking for center backs and defensive midfielders", tab1bg:"Your athletic background", phbg:"17-year-old center back from Atlanta. Club team: Atlanta United Academy. GPA: 3.8. Played for GA state team U16. 5ft 7in, 140 lbs. Looking for D1 opportunities...", tab2:"Paste your current profile", ph2:"Sarah Johnson | Soccer | Center Back\n5ft 7in | 140 lbs\n\nClub: Atlanta United Academy\nHigh School: Northview High School\n\nStats:\n- Played on varsity for 3 years\n- Team won region championship", expL:"Athletic achievements + stats", expPh:"Captain, Northview HS Varsity Soccer (2023-24): led team to state semifinal, 14W-2L record\nClub: Atlanta United Academy (5 years): 2x regional champions\nGA State Team U16 (2023): selected from 200+ tryout participants", eduL:"School, GPA + graduation year", eduPh:"Northview High School, Johns Creek GA, Class of 2025, GPA: 3.8, SAT: 1320", titL:"Sport + position + target level", titPh:"Soccer — Center Back — NCAA Division I", scores:[["98","Recruit Score"],["A+","Stats"],["Strong","Character"],["D1","Level"]], msg1:(t,b)=>"Write a complete sports recruiting profile for:\n\n"+t+"\n\nAthlete background:\n"+b+"\n\nCreate: (1) Recruiting email to coach, (2) Athletic resume with stats, (3) Personal bio.", msg2:(e,t)=>"Improve this sports recruiting profile. Make it more impressive and coach-ready:\n\n"+e+"\n\nTarget: "+t, msg3:(d)=>"Write a complete sports recruiting package:\n\nName: "+d.name+" | Email: "+d.email+" | Phone: "+d.phone+"\nSport + Position + Level: "+d.title+"\nAthletic Achievements: "+d.exp+"\nSchool + Academics: "+d.edu+"\nSkills + Measurables: "+d.skills },
    acting:{ docName:"acting resume", system:"You are an expert at writing acting resumes, modeling comp cards, and talent profiles. You know the exact format casting directors and agents expect. Make limited credits look impressive and help performers present themselves professionally. Use standard industry format.", tab1:"Role / agency / audition target", ph1:"Auditioning for: Broadway production of Hamilton (understudy)\nOr: Submitting to: CAA Talent Agency\nOr: Modeling for: Ford Models NYC", tab1bg:"Your performance background", phbg:"20 years old, 5ft 9in actress based in NYC. BFA Theatre from NYU. Regional theatre credits. Strong soprano voice. Training with Susan Batson...", tab2:"Paste your current resume", ph2:"Sarah Chen | Actress\n(212) 555-0100 | sarah@email.com\n\nTheatre:\n- Played Eliza in our school production of Hamilton\n- Was in three plays in high school...", expL:"Performance credits + training", expPh:"THEATRE: Eliza Schuyler (Hamilton) — NYU Skirball Center\nFILM: Lead in short film Quiet Hours — screened at Tribeca Film Festival\nTV: Co-star, Law and Order: SVU (NBC, 2023)\nTRAINING: Susan Batson Studio (2 years) | Classical Voice, NYU (4 years)", eduL:"Training + education", eduPh:"BFA Theatre, NYU Tisch School of the Arts, 2024 | Susan Batson Studio | Upright Citizens Brigade", titL:"Type + union status + target", titPh:"Actress, Singer-Dancer (Triple Threat) | Non-Union, seeking SAG-AFTRA | Targeting: Broadway, TV/Film", scores:[["Pro","Format"],["A+","Credits"],["Strong","Training"],["Ready","Castable"]], msg1:(t,b)=>"Write a complete acting/talent package for:\n\n"+t+"\n\nPerformer background:\n"+b+"\n\nCreate: (1) Professional acting resume in industry format, (2) Talent bio (3rd person, 150 words), (3) Cover letter to agent/casting director.", msg2:(e,t)=>"Improve this acting resume/profile. Make it more professional and industry-standard:\n\n"+e+"\n\nTarget: "+t, msg3:(d)=>"Write a complete acting/talent package:\n\nName: "+d.name+" | Contact: "+d.email+" | "+d.phone+"\nType + Target: "+d.title+"\nCredits + Training: "+d.exp+"\nEducation: "+d.edu+"\nSpecial Skills: "+d.skills },
    freelance:{ docName:"freelance profile", system:"You are an expert at writing freelance profiles, Upwork bios, Fiverr descriptions, and client proposals. Write profiles that convert clients, highlight ROI and results, and position the freelancer as a premium professional. Focus on client outcomes not just skills. Use ALL CAPS section headers.", tab1:"Platform / client / project target", ph1:"Platform: Upwork\nNiche: WordPress development for e-commerce businesses\nTarget rate: $75/hour\nIdeal client: small to mid-size e-commerce brands needing custom WooCommerce builds", tab1bg:"Your freelance background", phbg:"5 years freelance web developer. Completed 80+ projects. Expert in WordPress, WooCommerce, React. Average client rating 4.95 stars. Built stores doing $1M+ in annual revenue...", tab2:"Paste your current profile or proposal", ph2:"I am a web developer with 5 years of experience. I know WordPress very well and have done many projects. I am a hard worker and deliver on time. I am available to start immediately...", expL:"Projects + clients + results", expPh:"Built WooCommerce store for FashionBrand.com — generated $400K in first-year sales\n80+ Upwork projects, 4.97 stars, $150K+ earned\nSpecialty: page speed optimization — average 60% load time improvement", eduL:"Education + certifications", eduPh:"BS Computer Science, UCLA, 2018 | Google Analytics Certified | Shopify Partner", titL:"Your niche + target rate", titPh:"WordPress / WooCommerce Developer — $75-100/hour", scores:[["98","Profile Score"],["A+","Clarity"],["Strong","Social Proof"],["$$","Value"]], msg1:(t,b)=>"Write a complete freelance profile and proposal package targeting:\n\n"+t+"\n\nFreelancer background:\n"+b+"\n\nCreate: (1) Compelling Upwork/freelance bio, (2) Service description, (3) Sample winning proposal template.", msg2:(e,t)=>"Improve this freelance profile/proposal. Make it more compelling and results-focused:\n\n"+e+"\n\nTarget: "+t, msg3:(d)=>"Write a complete freelance profile package:\n\nName: "+d.name+" | Email: "+d.email+"\nNiche + Rate: "+d.title+"\nProjects + Results: "+d.exp+"\nEducation + Certs: "+d.edu+"\nSkills + Tools: "+d.skills+"\nBackground: "+d.summary },
    volunteer:{ docName:"volunteer application", system:"You are an expert at writing volunteer applications, nonprofit job applications, and AmeriCorps/Peace Corps applications. Show genuine passion for the cause, leadership in community impact, and mission alignment. Highlight service hours, programs led, and lives impacted. Use ALL CAPS section headers.", tab1:"Organization / program target", ph1:"Organization: Peace Corps\nProgram: Education sector, Sub-Saharan Africa\nEssay prompt: Why do you want to serve as a Peace Corps Volunteer? (500 words)\n\nOr: Applying to become a Big Brothers Big Sisters mentor", tab1bg:"Your service background", phbg:"Recent college grad with 200+ volunteer hours at local food bank. Led youth mentorship program for 2 years. Speak Spanish. Passionate about education equity...", tab2:"Paste your draft application", ph2:"I want to join the Peace Corps because I care about helping people. I have done volunteer work before and I think it would be a great experience. I am a hard worker and I learn quickly...", expL:"Volunteer + community service", expPh:"Youth mentor, Big Brothers Big Sisters (2 years): mentored 3 at-risk teens, all graduated high school\nFood bank volunteer (200+ hours, 3 years)\nFounded after-school tutoring program: served 30+ students per semester", eduL:"Education + relevant skills", eduPh:"BA Sociology, UC Berkeley, 2024 | Fluent: Spanish | Certified: First Aid/CPR", titL:"Target organization + role", titPh:"Peace Corps Volunteer — Education sector", scores:[["98","Mission Fit"],["A+","Passion"],["Strong","Impact"],["Pro","Commitment"]], msg1:(t,b)=>"Write a complete volunteer/nonprofit application for:\n\n"+t+"\n\nApplicant background:\n"+b+"\n\nCreate: (1) Compelling application essay, (2) Volunteer resume, (3) Cover letter. Show genuine passion, real impact, and mission alignment.", msg2:(e,t)=>"Improve this volunteer/nonprofit application. Make it more passionate, specific, and mission-aligned:\n\nOrganization: "+t+"\n\nDraft:\n"+e, msg3:(d)=>"Write a complete volunteer/nonprofit application:\n\nName: "+d.name+" | Email: "+d.email+" | Location: "+d.location+"\nTarget Organization: "+d.title+"\nService + Impact: "+d.exp+"\nEducation + Skills: "+d.edu+"\nAbout me: "+d.summary+"\n\nCreate: (1) Application essay, (2) Volunteer resume." },
    transfer:{ docName:"transfer application", system:"You are an expert at college transfer applications. Write transfer essays that honestly address why they are transferring, what they have accomplished, and why the new school is the right fit. Position community college achievements impressively. Use ALL CAPS section headers.", tab1:"Target transfer school", ph1:"Transferring to: UCLA (from Santa Monica College)\nTransfer essay prompt: How are your current studies preparing you for your intended major at UCLA? (500 words)\nMajor: Computer Science\nCompleted: 60 transfer units, 3.9 GPA", tab1bg:"Your current school + achievements", phbg:"Currently at Santa Monica College. 3.9 GPA, 60 units completed. Computer Science major. President of CS Club. Worked part-time while in school. First-gen student...", tab2:"Paste your draft transfer essay", ph2:"I am applying to transfer to UCLA because it has a great Computer Science program. At Santa Monica College I have taken many CS classes and done well. I think UCLA would be a better fit...", expL:"Achievements at current school", expPh:"CS Club President, Santa Monica College (1 year): grew membership from 12 to 60 students\nDean List every semester\nTA for Intro to Programming (1 semester)\nPart-time job while maintaining 3.9 GPA", eduL:"Current school + GPA + units", eduPh:"Santa Monica College, Computer Science, 60 units, GPA: 3.9, Expected transfer: Fall 2025", titL:"Target school + major", titPh:"UCLA — Computer Science", scores:[["98","Match Score"],["A+","Essay"],["Strong","Academics"],["Pro","Fit"]], msg1:(t,b)=>"Write a complete college transfer application for:\n\n"+t+"\n\nStudent background:\n"+b+"\n\nCreate: (1) Compelling transfer essay explaining why transferring and why this school, (2) Transfer resume, (3) Activity list.", msg2:(e,t)=>"Improve this transfer essay. Make it more compelling and show clearer fit:\n\nTarget: "+t+"\n\nDraft:\n"+e, msg3:(d)=>"Write a complete college transfer application:\n\nName: "+d.name+" | Email: "+d.email+"\nTarget School + Major: "+d.title+"\nAchievements at Current School: "+d.exp+"\nEducation + GPA: "+d.edu+"\nSkills + Interests: "+d.skills+"\nBackground: "+d.summary+"\n\nCreate: (1) Transfer essay, (2) Transfer resume." },
    interview:{ docName:"interview prep kit", system:"You are an expert interview coach. Create personalized prep materials including top likely questions, STAR-format answers tailored to the candidate, smart questions to ask the interviewer, company research talking points, and a negotiation script. Output clean plain text with clear numbered sections.", tab1:"Role + company + interview type", ph1:"Company: Google\nRole: Senior Product Manager\nInterview type: 4 rounds — behavioral, product design, analytical, leadership\nInterview date: 2 weeks away\n\nOr: Medical school interview at Johns Hopkins\nOr: Case interview at McKinsey", tab1bg:"Your background + nervous areas", phbg:"5 years PM experience. Strong on product sense but nervous about leadership questions. Biggest weakness: sometimes over-engineer solutions. Biggest strength: data-driven decision making...", tab2:"Paste a job description or interview guide", ph2:"Paste the job description, any interview prep materials you have, or questions already asked in screening rounds...", expL:"Your top 3-5 stories / examples", expPh:"Led checkout redesign: 22% conversion lift (use for: impact, data-driven)\nNavigated engineering disagreement: taught me about influence without authority\nFailed product launch: pivoted fast, learned to validate assumptions earlier", eduL:"Education + credentials", eduPh:"MBA, Wharton | BS CS, Berkeley", titL:"Interview type + company", titPh:"Behavioral + product interviews at Google for Senior PM", scores:[["Ready","Confidence"],["10","Questions"],["STAR","Format"],["Pro","Answers"]], msg1:(t,b)=>"Create a complete interview prep kit for:\n\n"+t+"\n\nCandidate background:\n"+b+"\n\nGenerate: (1) Top 10 most likely questions for this specific role/company, (2) STAR-format answers tailored to this candidate, (3) 5 smart questions to ask the interviewer, (4) Key company talking points, (5) Compensation negotiation script.", msg2:(e,t)=>"Improve these interview answers. Make them more specific, stronger STAR format, more memorable:\n\nInterview context: "+t+"\n\nExisting answers:\n"+e, msg3:(d)=>"Create a complete interview prep kit:\n\nCandidate: "+d.name+"\nInterview for: "+d.title+"\nBackground stories: "+d.exp+"\nEducation: "+d.edu+"\nStrengths + weaknesses: "+d.summary+"\n\nTop 10 questions + STAR answers + smart questions to ask + company talking points." },
    other:{ docName:"custom application", system:"You are an elite professional writer with expertise across all types of resumes, applications, essays, and professional documents. Adapt your style and format to whatever the user needs. Write documents that are compelling, well-structured, and tailored to the specific audience. Use ALL CAPS section headers.", tab1:"Describe what you are applying for", ph1:"I am applying for a grant to fund my community art project\nOr: I need a professional bio for my speaking profile\nOr: Applying for a radio DJ position at my local station\n\nDescribe what you need and any specific requirements...", tab1bg:"Your background", phbg:"Tell AI about yourself and what is relevant for this application...", tab2:"Paste your draft", ph2:"Paste whatever you have so far and AI will make it significantly better...", expL:"Relevant experience + achievements", expPh:"List anything relevant — work, projects, skills, accomplishments, anything that makes you the right person for this opportunity...", eduL:"Education + training + certifications", eduPh:"Any relevant education, training, or credentials...", titL:"What you are going for", titPh:"What position, grant, award, or opportunity are you applying for?", scores:[["98","Quality Score"],["A+","Clarity"],["Strong","Relevance"],["Pro","Format"]], msg1:(t,b)=>"Write a complete application document for:\n\n"+t+"\n\nApplicant background:\n"+b+"\n\nCreate the most compelling possible document for this specific application.", msg2:(e,t)=>"Dramatically improve this application document:\n\nTarget: "+t+"\n\nDraft:\n"+e, msg3:(d)=>"Write a complete application document:\n\nName: "+d.name+" | Email: "+d.email+" | Phone: "+d.phone+" | Location: "+d.location+"\nApplying for: "+d.title+"\nRelevant Experience: "+d.exp+"\nEducation: "+d.edu+"\nSkills: "+d.skills+"\nAbout: "+d.summary },
  };
  return m[id]||m.other;
}

// ── CSS ───────────────────────────────────────────────────────────────────────
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700;800;900&family=Inter:wght@300;400;500;600;700&display=swap');
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
:root{
  --bg:#F7F6F3;--card:#FFFFFF;--ink:#0F0F0F;--sub:#6B7280;--mut:#9CA3AF;
  --bdr:#E5E4E0;--bdr2:#D1D0CB;
  --acc:#1A1A2E;--acc2:#16213E;--hi:#4F7FFF;
  --ok:#059669;--err:#DC2626;--warn:#D97706;
  --tag:#EEF2FF;--tag-t:#3730A3;
}
html{scroll-behavior:smooth;}
body{background:var(--bg);color:var(--ink);font-family:'Inter',sans-serif;min-height:100vh;}

/* NAV */
.nav{background:var(--card);border-bottom:1px solid var(--bdr);padding:0 28px;display:flex;align-items:center;justify-content:space-between;height:56px;position:sticky;top:0;z-index:100;box-shadow:0 1px 0 var(--bdr);}
.logo{font-family:'Space Grotesk',sans-serif;font-size:18px;font-weight:800;letter-spacing:-.5px;color:var(--acc);display:flex;align-items:center;gap:8px;}
.logo-dot{width:7px;height:7px;background:var(--hi);border-radius:50%;}
.nav-tabs{display:flex;gap:2px;background:var(--bg);border:1px solid var(--bdr);border-radius:8px;padding:3px;}
.ntab{background:none;border:none;font-family:'Inter',sans-serif;font-size:12px;font-weight:600;color:var(--sub);padding:5px 13px;border-radius:6px;cursor:pointer;transition:all .15s;}
.ntab.on{background:var(--card);color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.1);}
.nav-r{display:flex;align-items:center;gap:10px;}
.nav-user{font-size:12px;color:var(--sub);font-weight:500;}
.nav-pro-badge{font-size:10px;font-weight:700;padding:4px 11px;border-radius:99px;background:linear-gradient(135deg,#4F7FFF,#7C3AED);color:#fff;letter-spacing:.3px;}
.nav-btn{font-family:'Space Grotesk',sans-serif;font-size:12px;font-weight:700;padding:7px 16px;border-radius:7px;border:none;background:var(--acc);color:#fff;cursor:pointer;transition:all .18s;}
.nav-btn:hover{background:var(--acc2);}
.nav-btn.ghost{background:none;border:1px solid var(--bdr2);color:var(--ink);}
.nav-btn.ghost:hover{background:var(--bg);}

/* WRAP */
.wrap{max-width:1040px;margin:0 auto;padding:0 20px 80px;}

/* HERO */
.hero{padding:56px 0 40px;display:grid;grid-template-columns:1fr 360px;gap:48px;align-items:center;}
@media(max-width:820px){.hero{grid-template-columns:1fr;gap:28px;padding:32px 0 24px;}}
.hero-kicker{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:var(--hi);margin-bottom:14px;}
.kicker-dot{width:6px;height:6px;border-radius:50%;background:var(--hi);}
.h1{font-family:'Space Grotesk',sans-serif;font-size:clamp(28px,4.5vw,50px);font-weight:900;line-height:1.04;letter-spacing:-2px;margin-bottom:14px;}
.h1 em{font-style:normal;color:var(--hi);}
.hero-sub{font-size:15px;line-height:1.75;color:var(--sub);margin-bottom:26px;max-width:440px;}
.hero-cta-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:24px;}
.hero-btn{font-family:'Space Grotesk',sans-serif;font-size:14px;font-weight:800;padding:13px 26px;border-radius:9px;border:none;background:linear-gradient(135deg,var(--acc),#2D3A8C);color:#fff;cursor:pointer;transition:all .2s;box-shadow:0 2px 8px rgba(26,26,46,.2);}
.hero-btn:hover{transform:translateY(-2px);box-shadow:0 8px 22px rgba(26,26,46,.3);}
.hero-note{font-size:12px;color:var(--mut);}
.hero-stats{display:flex;gap:28px;}
.hstat{text-align:left;}
.hstat-n{font-family:'Space Grotesk',sans-serif;font-size:22px;font-weight:900;color:var(--ink);letter-spacing:-1px;}
.hstat-l{font-size:11px;color:var(--mut);font-weight:500;margin-top:2px;}
.hero-card{background:var(--card);border:1px solid var(--bdr);border-radius:16px;padding:22px;box-shadow:0 4px 20px rgba(0,0,0,.06);}
.hero-card-lbl{font-size:10px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--mut);margin-bottom:3px;}
.hero-card-sub{font-size:11px;color:var(--sub);margin-bottom:14px;}
.type-pills{display:flex;flex-wrap:wrap;gap:5px;}
.type-pill{font-size:11px;font-weight:600;padding:4px 9px;border-radius:99px;border:1px solid var(--bdr);background:var(--bg);color:var(--sub);cursor:pointer;transition:all .15s;}
.type-pill:hover{border-color:var(--bdr2);color:var(--ink);}
.type-pill.on{color:#fff;border-color:transparent;}

/* SECTION LABEL */
.slabel{font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:var(--mut);margin-bottom:14px;display:flex;align-items:center;gap:10px;}
.slabel::after{content:'';flex:1;height:1px;background:var(--bdr);}
.slabel-note{font-size:11px;font-weight:500;letter-spacing:0;text-transform:none;color:var(--sub);margin-left:6px;font-style:italic;}

/* CASE GRID */
.case-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:6px;margin-bottom:24px;}
.case-btn{background:var(--card);border:1.5px solid var(--bdr);border-radius:11px;padding:12px 8px;cursor:pointer;transition:all .18s;text-align:center;font-family:'Inter',sans-serif;box-shadow:0 1px 3px rgba(0,0,0,.04);}
.case-btn:hover{border-color:var(--bdr2);transform:translateY(-2px);box-shadow:0 4px 12px rgba(0,0,0,.08);}
.case-btn.on{border-width:2px;}
.case-emoji{font-size:18px;display:block;margin-bottom:4px;}
.case-label{font-size:10px;font-weight:600;color:var(--ink);line-height:1.3;}

/* CARD */
.card{background:var(--card);border:1px solid var(--bdr);border-radius:14px;overflow:hidden;margin-bottom:24px;box-shadow:0 2px 8px rgba(0,0,0,.04);}

/* GEN TABS */
.gtabs{display:flex;border-bottom:1px solid var(--bdr);background:var(--bg);}
.gtab{flex:1;background:none;border:none;font-family:'Inter',sans-serif;font-size:12px;font-weight:600;color:var(--sub);padding:13px 6px;cursor:pointer;border-bottom:2px solid transparent;transition:all .18s;}
.gtab.on{color:var(--hi);border-bottom-color:var(--hi);background:var(--card);}

/* FORM */
.gen-body{padding:22px;}
.flabel{font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:var(--sub);margin-bottom:6px;display:block;}
.fsub{font-size:12px;color:var(--mut);margin-bottom:8px;letter-spacing:0;text-transform:none;font-weight:400;}
.tx{width:100%;background:var(--bg);border:1px solid var(--bdr);border-radius:9px;color:var(--ink);font-family:'Inter',sans-serif;font-size:13px;padding:11px 13px;resize:vertical;outline:none;transition:border-color .2s;line-height:1.6;}
.tx:focus{border-color:var(--hi);box-shadow:0 0 0 3px rgba(79,127,255,.09);}
.tx::placeholder{color:var(--mut);}
.fi{width:100%;background:var(--bg);border:1px solid var(--bdr);border-radius:9px;color:var(--ink);font-family:'Inter',sans-serif;font-size:13px;padding:11px 13px;outline:none;transition:border-color .2s;margin-bottom:12px;}
.fi:focus{border-color:var(--hi);}
.fi::placeholder{color:var(--mut);}
.frow{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;}
@media(max-width:560px){.frow{grid-template-columns:1fr;}}
.fgroup{margin-bottom:12px;}
.sk-row{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px;}
.sk-tag{background:var(--tag);color:var(--tag-t);font-size:11px;font-weight:600;padding:3px 9px;border-radius:99px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;}
.sk-tag:hover{background:#DDE4FF;}
.sk-add-wrap{display:flex;gap:5px;align-items:center;}
.sk-inp{background:var(--bg);border:1px solid var(--bdr);color:var(--ink);font-family:'Inter',sans-serif;font-size:12px;padding:4px 10px;border-radius:7px;outline:none;width:100px;}
.sk-btn{background:none;border:1.5px dashed var(--bdr2);color:var(--sub);font-size:11px;font-weight:600;padding:4px 10px;border-radius:99px;cursor:pointer;font-family:'Inter',sans-serif;}
.sk-btn:hover{border-color:var(--hi);color:var(--hi);}
.gen-actions{display:flex;justify-content:space-between;align-items:center;margin-top:18px;padding-top:16px;border-top:1px solid var(--bdr);}
.gen-note{font-size:12px;color:var(--sub);}
.gen-note.warn{color:var(--warn);font-weight:600;}
.gbtn{font-family:'Space Grotesk',sans-serif;font-size:14px;font-weight:800;padding:12px 26px;border-radius:9px;border:none;background:linear-gradient(135deg,var(--acc),#2D3A8C);color:#fff;cursor:pointer;transition:all .2s;display:flex;align-items:center;gap:7px;box-shadow:0 2px 8px rgba(26,26,46,.18);}
.gbtn:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 8px 22px rgba(26,26,46,.28);}
.gbtn:disabled{opacity:.3;cursor:not-allowed;transform:none;box-shadow:none;}
.gbtn.loading::after{content:'';display:inline-block;width:13px;height:13px;border:2px solid rgba(255,255,255,.3);border-top-color:#fff;border-radius:50%;animation:spin .6s linear infinite;}
@keyframes spin{to{transform:rotate(360deg)}}

/* GATE BANNER */
.gate-banner{background:linear-gradient(135deg,var(--acc),#2D3A8C);border-radius:14px;padding:24px 28px;margin-bottom:24px;color:#fff;display:flex;justify-content:space-between;align-items:center;gap:20px;}
@media(max-width:560px){.gate-banner{flex-direction:column;text-align:center;}}
.gate-banner-h{font-family:'Space Grotesk',sans-serif;font-size:18px;font-weight:800;margin-bottom:4px;}
.gate-banner-p{font-size:13px;opacity:.8;line-height:1.5;}
.gate-banner-btn{font-family:'Space Grotesk',sans-serif;font-size:13px;font-weight:800;padding:11px 22px;border-radius:9px;border:none;background:#fff;color:var(--acc);cursor:pointer;transition:all .18s;white-space:nowrap;flex-shrink:0;}
.gate-banner-btn:hover{transform:translateY(-1px);box-shadow:0 5px 16px rgba(0,0,0,.2);}

/* SCORES */
.scores{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:16px;}
@media(max-width:560px){.scores{grid-template-columns:repeat(2,1fr);}}
.score-c{background:var(--card);border:1px solid var(--bdr);border-radius:12px;padding:14px 12px;text-align:center;box-shadow:0 1px 4px rgba(0,0,0,.05);}
.score-n{font-family:'Space Grotesk',sans-serif;font-size:24px;font-weight:900;color:var(--hi);letter-spacing:-1px;}
.score-l{font-size:10px;color:var(--sub);margin-top:3px;font-weight:600;letter-spacing:.6px;text-transform:uppercase;}

/* RESULT */
.result-wrap{background:var(--card);border:1px solid var(--bdr);border-radius:14px;overflow:hidden;margin-bottom:24px;position:relative;box-shadow:0 2px 8px rgba(0,0,0,.04);}
.result-bar{background:var(--bg);border-bottom:1px solid var(--bdr);padding:12px 20px;display:flex;align-items:center;justify-content:space-between;}
.result-label{font-size:12px;font-weight:700;display:flex;align-items:center;gap:7px;}
.ok-badge{background:#ECFDF5;color:var(--ok);font-size:10px;font-weight:800;padding:2px 8px;border-radius:99px;}
.result-acts{display:flex;gap:6px;}
.act-btn{font-family:'Inter',sans-serif;font-size:12px;font-weight:600;padding:5px 13px;border-radius:7px;border:1px solid var(--bdr2);background:none;color:var(--ink);cursor:pointer;transition:all .13s;}
.act-btn:hover{background:var(--bg);}
.result-body{padding:24px;white-space:pre-wrap;font-family:'Inter',sans-serif;font-size:13px;line-height:1.85;color:var(--ink);}
.result-blur{filter:blur(6px);pointer-events:none;user-select:none;max-height:260px;overflow:hidden;mask-image:linear-gradient(to bottom,black 0%,black 40%,transparent 100%);-webkit-mask-image:linear-gradient(to bottom,black 0%,black 40%,transparent 100%);}
.gate-overlay{position:absolute;bottom:0;left:0;right:0;padding:32px 32px 36px;background:linear-gradient(to bottom,rgba(255,255,255,0) 0%,rgba(255,255,255,.92) 25%,rgba(255,255,255,1) 55%);display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;}
.gate-lock-box{width:48px;height:48px;border-radius:13px;background:linear-gradient(135deg,var(--acc),#2D3A8C);display:flex;align-items:center;justify-content:center;font-size:22px;margin-bottom:2px;box-shadow:0 4px 16px rgba(26,26,46,.25);}
.gate-overlay-h{font-family:'Space Grotesk',sans-serif;font-size:21px;font-weight:900;letter-spacing:-.5px;color:var(--ink);}
.gate-overlay-s{font-size:13px;color:var(--sub);line-height:1.6;max-width:320px;}
.gate-overlay-btn{font-family:'Space Grotesk',sans-serif;font-size:14px;font-weight:800;padding:14px 34px;border-radius:10px;border:none;background:linear-gradient(135deg,var(--acc),#2D3A8C);color:#fff;cursor:pointer;transition:all .2s;margin-top:4px;box-shadow:0 2px 8px rgba(26,26,46,.2);}
.gate-overlay-btn:hover{transform:translateY(-2px);box-shadow:0 8px 24px rgba(26,26,46,.32);}
.gate-perks{display:flex;gap:20px;flex-wrap:wrap;justify-content:center;}
.gate-perk{font-size:11px;color:var(--sub);display:flex;align-items:center;gap:4px;font-weight:500;}
.gate-price-note{font-size:11px;color:var(--mut);}

/* PRICING */
.price-hero{text-align:center;padding:44px 0 32px;}
.price-h1{font-family:'Space Grotesk',sans-serif;font-size:clamp(26px,4vw,44px);font-weight:900;letter-spacing:-1.5px;margin-bottom:10px;}
.price-sub{color:var(--sub);font-size:14px;margin-bottom:8px;}
.price-venmo-tag{display:inline-flex;align-items:center;gap:5px;background:#EEF4FF;border:1px solid #C7D9FF;color:#3B6FEF;font-size:11px;font-weight:700;padding:6px 14px;border-radius:99px;}
.price-stats{display:flex;gap:36px;justify-content:center;margin-top:24px;margin-bottom:8px;}
.pstat-n{font-family:'Space Grotesk',sans-serif;font-size:30px;font-weight:900;color:var(--hi);letter-spacing:-1px;}
.pstat-l{font-size:10px;color:var(--mut);margin-top:2px;text-transform:uppercase;letter-spacing:.5px;font-weight:600;}
.pc{background:var(--card);border:2px solid var(--hi);border-radius:18px;padding:30px;max-width:420px;margin:0 auto 48px;box-shadow:0 0 0 1px var(--hi),0 8px 32px rgba(79,127,255,.1);}
.pc-amount{font-family:'Space Grotesk',sans-serif;font-size:52px;font-weight:900;letter-spacing:-3px;margin-bottom:4px;}
.pc-amount sub{font-size:15px;font-weight:500;color:var(--sub);letter-spacing:0;vertical-align:middle;}
.pc-desc{font-size:13px;color:var(--sub);margin-bottom:22px;line-height:1.5;}
.pc-list{list-style:none;margin-bottom:26px;}
.pc-list li{font-size:13px;color:var(--sub);padding:8px 0;border-bottom:1px solid var(--bdr);display:flex;align-items:center;gap:9px;}
.pc-list li:last-child{border-bottom:none;}
.pc-list li::before{content:'✓';color:var(--ok);font-weight:800;font-size:12px;flex-shrink:0;}
.pc-btn{width:100%;border:none;border-radius:11px;color:#fff;font-family:'Space Grotesk',sans-serif;font-size:14px;font-weight:800;padding:14px;cursor:pointer;background:linear-gradient(135deg,var(--acc),#2D3A8C);transition:all .2s;box-shadow:0 2px 8px rgba(26,26,46,.2);}
.pc-btn:hover{transform:translateY(-1px);box-shadow:0 8px 22px rgba(26,26,46,.28);}

/* MODAL */
.ov{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:200;display:flex;align-items:center;justify-content:center;padding:20px;backdrop-filter:blur(6px);}
.modal{background:var(--card);border-radius:20px;padding:36px;width:100%;max-width:420px;position:relative;box-shadow:0 24px 64px rgba(0,0,0,.2);}
.modal::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:linear-gradient(90deg,var(--hi),#7C3AED);border-radius:20px 20px 0 0;}
.mx{position:absolute;top:16px;right:16px;background:var(--bg);border:1px solid var(--bdr);color:var(--sub);width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:13px;transition:all .15s;}
.mx:hover{background:var(--bdr);color:var(--ink);}
.modal-h{font-family:'Space Grotesk',sans-serif;font-size:20px;font-weight:800;margin-bottom:4px;letter-spacing:-.5px;}
.modal-s{font-size:13px;color:var(--sub);margin-bottom:22px;line-height:1.55;}
.modal-tabs{display:flex;background:var(--bg);border:1px solid var(--bdr);border-radius:9px;padding:3px;margin-bottom:22px;gap:3px;}
.modal-tab{flex:1;background:none;border:none;font-family:'Inter',sans-serif;font-size:13px;font-weight:600;color:var(--sub);padding:8px;border-radius:7px;cursor:pointer;transition:all .15s;}
.modal-tab.on{background:var(--card);color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.08);}
.vbox{background:#EEF4FF;border:1px solid #C7D9FF;border-radius:12px;padding:16px;margin-bottom:18px;}
.vrow{display:flex;justify-content:space-between;font-size:13px;padding:4px 0;}
.vl{color:var(--sub);}
.vv{font-weight:700;font-family:'Space Grotesk',sans-serif;}
.steps{margin-bottom:18px;}
.si{display:flex;gap:12px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--bdr);}
.si:last-child{border-bottom:none;}
.sn{background:var(--tag);color:var(--tag-t);font-size:11px;font-weight:800;width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;}
.st{font-size:13px;font-weight:500;line-height:1.4;}
.st small{color:var(--sub);font-weight:400;font-size:11px;display:block;margin-top:2px;}
.vbtn{width:100%;border:none;border-radius:10px;color:#fff;font-family:'Space Grotesk',sans-serif;font-size:14px;font-weight:800;padding:14px;cursor:pointer;background:#008AFF;margin-bottom:8px;transition:all .18s;}
.vbtn:hover{opacity:.9;transform:translateY(-1px);}
.ml{font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:var(--sub);margin-bottom:7px;display:block;}
.mi{width:100%;background:var(--bg);border:1px solid var(--bdr);border-radius:9px;color:var(--ink);font-family:'Inter',sans-serif;font-size:13px;padding:11px 13px;outline:none;transition:border-color .2s;margin-bottom:12px;}
.mi:focus{border-color:var(--hi);box-shadow:0 0 0 3px rgba(79,127,255,.09);}
.modal-btn{width:100%;border:none;border-radius:10px;color:#fff;font-family:'Space Grotesk',sans-serif;font-size:14px;font-weight:800;padding:14px;cursor:pointer;transition:all .2s;box-shadow:0 2px 8px rgba(26,26,46,.18);}
.modal-btn.acc{background:linear-gradient(135deg,var(--acc),#2D3A8C);}
.modal-btn.ok{background:linear-gradient(135deg,#047857,var(--ok));}
.modal-btn:hover{transform:translateY(-1px);box-shadow:0 6px 18px rgba(26,26,46,.25);}
.modal-link{text-align:center;margin-top:10px;font-size:12px;color:var(--mut);cursor:pointer;}
.modal-link:hover{color:var(--ink);}
.modal-err{font-size:12px;color:var(--err);margin-bottom:12px;padding:8px 12px;background:#FEF2F2;border-radius:7px;border:1px solid #FECACA;}
.code-input-wrap{display:flex;gap:8px;margin-bottom:12px;}
.code-inp{flex:1;background:var(--bg);border:1px solid var(--bdr);border-radius:9px;color:var(--ink);font-family:'Space Grotesk',monospace;font-size:14px;font-weight:700;padding:11px 13px;outline:none;transition:border-color .2s;letter-spacing:1px;text-transform:uppercase;}
.code-inp:focus{border-color:var(--hi);}
.code-btn{font-family:'Space Grotesk',sans-serif;font-size:13px;font-weight:800;padding:11px 18px;border-radius:9px;border:none;background:var(--acc);color:#fff;cursor:pointer;white-space:nowrap;transition:all .18s;}
.code-btn:hover{background:var(--acc2);}
.divider{display:flex;align-items:center;gap:10px;margin:16px 0;font-size:11px;color:var(--mut);}
.divider::before,.divider::after{content:'';flex:1;height:1px;background:var(--bdr);}

/* TOAST */
.toast{position:fixed;bottom:24px;right:24px;border-radius:11px;padding:12px 20px;font-size:13px;font-weight:600;z-index:300;animation:slideup .25s ease;max-width:300px;box-shadow:0 8px 32px rgba(0,0,0,.2);display:flex;align-items:center;gap:8px;}
.toast.ok{background:var(--ok);color:#fff;}
.toast.err{background:var(--err);color:#fff;}
.toast.inf{background:var(--acc);color:#fff;}
@keyframes slideup{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
`;

// ── MAIN COMPONENT ────────────────────────────────────────────────────────────
export default function ResumeAI() {
  // auth state
  const [user, setUser]           = useState(null); // {id, email, token}
  const [isPro, setIsPro]         = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  // ui state
  const [tab, setTab]             = useState("builder");
  const [useCase, setUseCase]     = useState("job");
  const [genTab, setGenTab]       = useState("match");
  const [loading, setLoading]     = useState(false);
  const [result, setResult]       = useState(null);
  const [copied, setCopied]       = useState(false);
  const [modal, setModal]         = useState(null); // "auth" | "pay"
  const [authTab, setAuthTab]     = useState("signup"); // "signup" | "login"
  const [payStep, setPayStep]     = useState("venmo"); // "venmo" | "code"
  const [toast, setToast]         = useState(null);
  const [genCount, setGenCount]   = useState(0);

  // form: generate
  const [target, setTarget]       = useState("");
  const [bg, setBg]               = useState("");
  const [existing, setExisting]   = useState("");
  const [name, setName]           = useState("");
  const [email, setEmail]         = useState("");
  const [phone, setPhone]         = useState("");
  const [location, setLocation]   = useState("");
  const [title, setTitle]         = useState("");
  const [summary, setSummary]     = useState("");
  const [exp, setExp]             = useState("");
  const [edu, setEdu]             = useState("");
  const [skills, setSkills]       = useState(["Leadership","Communication","Teamwork"]);
  const [newSkill, setNewSkill]   = useState("");

  // form: auth
  const [authEmail, setAuthEmail] = useState("");
  const [authPass, setAuthPass]   = useState("");
  const [authErr, setAuthErr]     = useState("");
  const [authBusy, setAuthBusy]   = useState(false);

  // form: code + pay email
  const [code, setCode]           = useState("");
  const [codeErr, setCodeErr]     = useState("");
  const [payEmail, setPayEmail]   = useState("");

  const toast_ = (msg, type="ok") => { setToast({msg,type}); setTimeout(()=>setToast(null),3500); };

  // ── RESTORE SESSION ────────────────────────────────────────────────────────
  useEffect(()=>{
    (async()=>{
      try {
        const token = localStorage.getItem("rai_token");
        if (!token) { setAuthLoading(false); return; }
        const u = await sb.getUser(token);
        if (u?.email) {
          const profile = await sb.getProfile(u.email, token);
          setUser({id:u.id, email:u.email, token});
          setIsPro(!!profile?.is_pro);
        }
      } catch { localStorage.removeItem("rai_token"); }
      finally { setAuthLoading(false); }
    })();
  },[]);

  const ctx = getCtx(useCase);
  const uc  = USE_CASES.find(u=>u.id===useCase)||USE_CASES[0];

  const switchCase = (id) => { setUseCase(id); setResult(null); setTarget(""); setBg(""); setExisting(""); setGenTab("match"); };

  // ── AUTH ───────────────────────────────────────────────────────────────────
  const handleAuth = async(e) => {
    e.preventDefault();
    if (!authEmail||!authPass) { setAuthErr("Fill in all fields"); return; }
    setAuthBusy(true); setAuthErr("");
    try {
      let data;
      if (authTab==="signup") {
        await sb.signUp(authEmail, authPass);
        data = await sb.signIn(authEmail, authPass);
      } else {
        data = await sb.signIn(authEmail, authPass);
      }
      const token = data.access_token;
      const u = data.user || await sb.getUser(token);
      localStorage.setItem("rai_token", token);
      if (authTab==="signup") {
        await sb.upsertProfile(u.email, token);
      }
      const profile = await sb.getProfile(u.email, token);
      setUser({id:u.id, email:u.email, token});
      setIsPro(!!profile?.is_pro);
      setModal(null);
      setAuthEmail(""); setAuthPass("");
      toast_(authTab==="signup"?"Account created! Welcome 🎉":"Welcome back!");
    } catch(err) {
      setAuthErr(err.message.includes("already registered")?"Email already in use — try logging in":err.message.includes("Invalid login")?"Wrong email or password":err.message.slice(0,80));
    } finally { setAuthBusy(false); }
  };

  const handleSignOut = () => {
    localStorage.removeItem("rai_token");
    setUser(null); setIsPro(false);
    toast_("Signed out","inf");
  };

  // ── PRO CODE ───────────────────────────────────────────────────────────────
  const handleCode = async() => {
    if (!user) { setModal("auth"); return; }
    const trimmed = code.trim().toUpperCase();
    if (!PRO_CODES.includes(trimmed)) { setCodeErr("Invalid code — double check and try again"); return; }
    setCodeErr("");
    try {
      await sb.setPro(user.email, user.token);
      setIsPro(true);
      setModal(null); setCode("");
      toast_("Pro activated — unlimited generations unlocked 🔥");
    } catch(err) {
      setCodeErr("Something went wrong — try again");
    }
  };

  // ── GENERATE ───────────────────────────────────────────────────────────────
  const generate = useCallback(async() => {
    if (!user) { setModal("auth"); return; }
    if (!isPro && genCount >= 1) { setPayEmail(user?.email||""); setModal("pay"); return; }

    let msg = "";
    if (genTab==="match") {
      if (!target.trim()) { toast_("Fill in the target field first","err"); return; }
      msg = ctx.msg1(target, bg);
    } else if (genTab==="improve") {
      if (!existing.trim()) { toast_("Paste your existing document first","err"); return; }
      msg = ctx.msg2(existing, target);
    } else {
      if (!name.trim()) { toast_("Enter your name first","err"); return; }
      msg = ctx.msg3({name,email,phone,location,title,summary,exp,edu,skills:skills.join(", ")});
    }

    setLoading(true); setResult(null);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          model:"claude-sonnet-4-6",
          max_tokens:4000,
          system:ctx.system,
          messages:[{role:"user",content:msg}]
        })
      });
      if (!res.ok) throw new Error("API error "+res.status);
      const data = await res.json();
      if (data.error) throw new Error(data.error.message);
      const text = (data.content||[]).map(b=>b.text||"").join("").trim();
      setResult(text);
      setGenCount(c=>c+1);
      if (!isPro) toast_("Generated! Upgrade to read and download 🔒","inf");
      else toast_("Generated! Copy or download below");
    } catch(err) {
      toast_(err.message.slice(0,70),"err");
    } finally { setLoading(false); }
  },[user,isPro,genCount,genTab,target,bg,existing,name,email,phone,location,title,summary,exp,edu,skills,ctx]);

  const copy = () => {
    navigator.clipboard.writeText(result||"").then(()=>{setCopied(true);setTimeout(()=>setCopied(false),2000);toast_("Copied to clipboard");});
  };
  const download = () => {
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([result||""],{type:"text/plain"}));
    a.download=useCase+"-"+Date.now()+".txt";
    a.click(); toast_("Downloaded");
  };
  const addSkill = () => {
    if (newSkill.trim()&&!skills.includes(newSkill.trim())) { setSkills(s=>[...s,newSkill.trim()]); setNewSkill(""); }
  };

  const genBtnLabel = () => {
    if (loading) return "Writing...";
    if (!user) return "Sign in to generate";
    if (!isPro && genCount>=1) return "Upgrade to continue";
    return "Generate " + uc.emoji;
  };

  if (authLoading) return (
    <>
      <style>{CSS}</style>
      <div style={{display:"flex",alignItems:"center",justifyContent:"center",minHeight:"100vh",flexDirection:"column",gap:14}}>
        <div style={{width:36,height:36,border:"3px solid var(--bdr)",borderTopColor:"var(--hi)",borderRadius:"50%",animation:"spin .65s linear infinite"}}/>
        <div style={{fontSize:13,color:"var(--sub)"}}>Loading...</div>
      </div>
    </>
  );

  return (
    <>
      <style>{CSS}</style>

      {/* NAV */}
      <nav className="nav">
        <div className="logo"><div className="logo-dot"/>ResumeAI</div>
        <div className="nav-tabs">
          {[["builder","Builder"],["pricing","Pricing"]].map(([id,label])=>(
            <button key={id} className={"ntab"+(tab===id?" on":"")} onClick={()=>setTab(id)}>{label}</button>
          ))}
        </div>
        <div className="nav-r">
          {user ? (<>
            {isPro && <span className="nav-pro-badge">PRO</span>}
            <span className="nav-user">{user.email.split("@")[0]}</span>
            <button className="nav-btn ghost" onClick={handleSignOut}>Sign out</button>
          </>) : (<>
            <button className="nav-btn ghost" onClick={()=>{setAuthTab("login");setModal("auth");}}>Log in</button>
            <button className="nav-btn" onClick={()=>{setAuthTab("signup");setModal("auth");}}>Sign up free</button>
          </>)}
        </div>
      </nav>

      <div className="wrap">

        {tab==="builder" && (<>

          {/* HERO */}
          <div className="hero">
            <div>
              <div className="hero-kicker"><span className="kicker-dot"/>AI-powered · 20 application types</div>
              <h1 className="h1">One tool for<br/><em>every application</em></h1>
              <p className="hero-sub">Jobs, college, cover letters, LinkedIn, executive, medical, legal, teaching, military, sports, acting and more — AI writes the perfect document every time.</p>
              <div className="hero-cta-row">
                {user
                  ? <button className="hero-btn" onClick={()=>document.getElementById("picker").scrollIntoView({behavior:"smooth"})}>Build mine →</button>
                  : <button className="hero-btn" onClick={()=>{setAuthTab("signup");setModal("auth");}}>Get started free →</button>
                }
                <span className="hero-note">1 free generation · then {PRICE}/mo</span>
              </div>
              <div className="hero-stats">
                <div className="hstat"><div className="hstat-n">20</div><div className="hstat-l">Application types</div></div>
                <div className="hstat"><div className="hstat-n">3</div><div className="hstat-l">Generation modes</div></div>
                <div className="hstat"><div className="hstat-n">∞</div><div className="hstat-l">With Pro</div></div>
              </div>
            </div>
            <div className="hero-card">
              <div className="hero-card-lbl">Works for all of these</div>
              <div className="hero-card-sub">Click any to jump straight in</div>
              <div className="type-pills">
                {USE_CASES.map(u=>(
                  <span key={u.id} className={"type-pill"+(useCase===u.id?" on":"")}
                    style={useCase===u.id?{background:u.color,borderColor:u.color}:{}}
                    onClick={()=>{switchCase(u.id);document.getElementById("picker").scrollIntoView({behavior:"smooth"});}}
                  >{u.emoji} {u.label}</span>
                ))}
              </div>
            </div>
          </div>

          {/* PICKER */}
          <div className="slabel" id="picker">
            What are you applying for?
            <span className="slabel-note">20 types · pick one and the form adapts</span>
          </div>
          <div className="case-grid">
            {USE_CASES.map(u=>(
              <button key={u.id}
                className={"case-btn"+(useCase===u.id?" on":"")}
                style={useCase===u.id?{borderColor:u.color}:{}}
                onClick={()=>switchCase(u.id)}
              >
                <span className="case-emoji">{u.emoji}</span>
                <span className="case-label" style={useCase===u.id?{color:u.color}:{}}>{u.label}</span>
              </button>
            ))}
          </div>

          {/* GATE BANNER */}
          {user && !isPro && genCount>=1 && (
            <div className="gate-banner">
              <div>
                <div className="gate-banner-h">Your document is ready to unlock</div>
                <p className="gate-banner-p">Upgrade to Pro to read it, copy it, download it — and generate unlimited documents across all 20 types.</p>
              </div>
              <button className="gate-banner-btn" onClick={()=>{setPayEmail(user?.email||"");setModal("pay");}}>Upgrade — {PRICE}/mo →</button>
            </div>
          )}

          {/* GENERATOR */}
          <div className="slabel">Build your {ctx.docName}</div>
          <div className="card">
            <div className="gtabs">
              {[["match","🎯 "+ctx.tab1],["improve","⚡ Improve existing"],["scratch","✦ Build from scratch"]].map(([id,label])=>(
                <button key={id} className={"gtab"+(genTab===id?" on":"")} onClick={()=>{setGenTab(id);setResult(null);}}>{label}</button>
              ))}
            </div>

            <div className="gen-body">
              {genTab==="match" && (<>
                <div className="fgroup">
                  <label className="flabel">{ctx.tab1}</label>
                  <textarea className="tx" rows={7} placeholder={ctx.ph1} value={target} onChange={e=>setTarget(e.target.value)}/>
                </div>
                <div className="fgroup">
                  <label className="flabel">{ctx.tab1bg}</label>
                  <textarea className="tx" rows={5} placeholder={ctx.phbg} value={bg} onChange={e=>setBg(e.target.value)}/>
                </div>
              </>)}

              {genTab==="improve" && (<>
                <div className="fgroup">
                  <label className="flabel">{ctx.tab2}</label>
                  <span className="fsub">AI will make it significantly stronger</span>
                  <textarea className="tx" rows={12} placeholder={ctx.ph2} value={existing} onChange={e=>setExisting(e.target.value)}/>
                </div>
                <div className="fgroup">
                  <label className="flabel">Context (optional)</label>
                  <span className="fsub">What are you applying for? Helps AI tailor improvements</span>
                  <textarea className="tx" rows={3} placeholder={ctx.ph1.split("\n")[0]} value={target} onChange={e=>setTarget(e.target.value)}/>
                </div>
              </>)}

              {genTab==="scratch" && (<>
                <div className="frow">
                  <div><label className="flabel">Full name</label><input className="fi" placeholder="Alex Rivera" value={name} onChange={e=>setName(e.target.value)}/></div>
                  <div><label className="flabel">{ctx.titL}</label><input className="fi" placeholder={ctx.titPh} value={title} onChange={e=>setTitle(e.target.value)}/></div>
                </div>
                <div className="frow">
                  <div><label className="flabel">Email</label><input className="fi" placeholder="alex@email.com" value={email} onChange={e=>setEmail(e.target.value)}/></div>
                  <div><label className="flabel">Phone</label><input className="fi" placeholder="+1 (555) 000-0000" value={phone} onChange={e=>setPhone(e.target.value)}/></div>
                </div>
                <div className="frow">
                  <div><label className="flabel">Location</label><input className="fi" placeholder="New York, NY" value={location} onChange={e=>setLocation(e.target.value)}/></div>
                  <div><label className="flabel">{ctx.eduL}</label><input className="fi" placeholder={ctx.eduPh} value={edu} onChange={e=>setEdu(e.target.value)}/></div>
                </div>
                <div className="fgroup">
                  <label className="flabel">{ctx.expL}</label>
                  <textarea className="tx" rows={5} placeholder={ctx.expPh} value={exp} onChange={e=>setExp(e.target.value)}/>
                </div>
                <div className="fgroup">
                  <label className="flabel">About you (optional)</label>
                  <textarea className="tx" rows={3} placeholder="Your goals, what makes you unique, personal story..." value={summary} onChange={e=>setSummary(e.target.value)}/>
                </div>
                <div className="fgroup">
                  <label className="flabel">Skills + keywords</label>
                  <div className="sk-row">
                    {skills.map(s=>(
                      <div key={s} className="sk-tag" onClick={()=>setSkills(p=>p.filter(x=>x!==s))}>{s}<span style={{opacity:.6,fontSize:10}}>×</span></div>
                    ))}
                    <div className="sk-add-wrap">
                      <input className="sk-inp" placeholder="Add skill..." value={newSkill} onChange={e=>setNewSkill(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addSkill()}/>
                      <button className="sk-btn" onClick={addSkill}>+ Add</button>
                    </div>
                  </div>
                </div>
              </>)}

              <div className="gen-actions">
                <span className={"gen-note"+(user&&!isPro&&genCount>=1?" warn":"")}>
                  {!user?"Sign up free to generate"
                    :!isPro&&genCount===0?"1 free generation · then "+PRICE+"/mo"
                    :!isPro&&genCount>=1?"Upgrade to unlock your document"
                    :"Pro · unlimited generations"}
                </span>
                <button className={"gbtn"+(loading?" loading":"")} onClick={generate} disabled={loading}>
                  {genBtnLabel()}
                </button>
              </div>
            </div>
          </div>

          {/* RESULT */}
          {result && (<>
            <div className="slabel">
              Your {ctx.docName}
              <span style={{fontSize:11,fontWeight:400,letterSpacing:0,textTransform:"none",color:"var(--ok)",marginLeft:6}}>✓ Generated successfully</span>
            </div>
            <div className="scores">
              {ctx.scores.map(([n,l])=>(
                <div key={l} className="score-c"><div className="score-n">{n}</div><div className="score-l">{l}</div></div>
              ))}
            </div>
            <div className="result-wrap">
              <div className="result-bar">
                <div className="result-label">{uc.emoji} {ctx.docName} <span className="ok-badge">READY</span></div>
                <div className="result-acts">
                  {isPro && <button className="act-btn" onClick={copy}>{copied?"Copied ✓":"Copy text"}</button>}
                  {isPro && <button className="act-btn" onClick={download}>Download .txt</button>}
                </div>
              </div>
              {isPro ? (
                <div className="result-body">{result}</div>
              ) : (<>
                <div className="result-blur"><div className="result-body">{result}</div></div>
                <div className="gate-overlay">
                  <div className="gate-lock-box">🔒</div>
                  <div className="gate-overlay-h">Your {ctx.docName} is ready</div>
                  <p className="gate-overlay-s">Upgrade to Pro to read it, copy it, and download it — plus unlimited generations across all 20 application types.</p>
                  <button className="gate-overlay-btn" onClick={()=>{setPayEmail(user?.email||"");setModal("pay");}}>Unlock with Pro — {PRICE}/mo →</button>
                  <div className="gate-perks">
                    <span className="gate-perk">✓ Unlimited generations</span>
                    <span className="gate-perk">✓ All 20 types</span>
                    <span className="gate-perk">✓ Instant download</span>
                  </div>
                  <div className="gate-price-note">Pay with Venmo @{VENMO} · no credit card needed</div>
                </div>
              </>)}
            </div>
          </>)}

        </>)}

        {tab==="pricing" && (<>
          <div className="price-hero">
            <h2 className="price-h1">One plan. Every application.</h2>
            <p className="price-sub">Jobs, college, cover letters, LinkedIn, executive, medical, legal and 13 more types.</p>
            <div className="price-venmo-tag">💙 Pay @{VENMO} on Venmo · no credit card needed</div>
            <div className="price-stats">
              {[["20","application types"],["3","generation modes"],["∞","with Pro"]].map(([n,l])=>(
                <div key={l}><div className="pstat-n">{n}</div><div className="pstat-l">{l}</div></div>
              ))}
            </div>
          </div>
          <div className="pc">
            <div style={{fontSize:11,fontWeight:700,letterSpacing:1.5,textTransform:"uppercase",color:"var(--hi)",marginBottom:10}}>Pro plan</div>
            <div className="pc-amount">{PRICE}<sub>/mo</sub></div>
            <p className="pc-desc">Unlimited generations across all 20 application types.</p>
            <ul className="pc-list">
              {["Unlimited generations — all 20 types","Jobs, college, cover letters, LinkedIn profiles","Executive, medical, legal, teaching, creative","Interview prep kits with STAR answers","Military, sports, acting, freelance and more","3 modes: match, improve, from scratch","Instant copy + .txt download","Cancel anytime"].map(f=><li key={f}>{f}</li>)}
            </ul>
            <button className="pc-btn" onClick={()=>{setTab("builder");if(user){setPayEmail(user.email);setModal("pay");}else{setModal("auth");}}}>
              {user?"Get Pro — "+PRICE+"/mo →":"Sign up free & upgrade →"}
            </button>
          </div>
        </>)}

      </div>

      {/* ── AUTH MODAL ── */}
      {modal==="auth" && (
        <div className="ov" onClick={()=>{setModal(null);setAuthErr("");}}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <button className="mx" onClick={()=>{setModal(null);setAuthErr("");}}>✕</button>
            <div className="modal-h">{authTab==="signup"?"Create your account":"Welcome back"}</div>
            <p className="modal-s">{authTab==="signup"?"Free account · stored in the cloud · 1 free generation":"Sign in to access your account and generations"}</p>
            <div className="modal-tabs">
              <button className={"modal-tab"+(authTab==="signup"?" on":"")} onClick={()=>{setAuthTab("signup");setAuthErr("");}}>Sign up</button>
              <button className={"modal-tab"+(authTab==="login"?" on":"")} onClick={()=>{setAuthTab("login");setAuthErr("");}}>Log in</button>
            </div>
            {authErr && <div className="modal-err">{authErr}</div>}
            <form onSubmit={handleAuth}>
              <label className="ml">Email</label>
              <input type="email" className="mi" placeholder="you@email.com" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} required/>
              <label className="ml">Password</label>
              <input type="password" className="mi" placeholder={authTab==="signup"?"Create a password (6+ chars)":"Your password"} value={authPass} onChange={e=>setAuthPass(e.target.value)} required minLength={6}/>
              <button type="submit" className="modal-btn acc" disabled={authBusy}>
                {authBusy?"Working...":(authTab==="signup"?"Create free account →":"Sign in →")}
              </button>
            </form>
            <p className="modal-link" onClick={()=>setAuthTab(authTab==="signup"?"login":"signup")}>
              {authTab==="signup"?"Already have an account? Log in":"No account? Sign up free"}
            </p>
          </div>
        </div>
      )}

      {/* ── PAY MODAL ── */}
      {modal==="pay" && (
        <div className="ov" onClick={()=>{setModal(null);setPayStep("venmo");setCode("");setCodeErr("");}}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <button className="mx" onClick={()=>{setModal(null);setPayStep("venmo");setCode("");setCodeErr("");}}>✕</button>
            <div className="modal-h">Unlock your {uc.emoji} {ctx.docName}</div>
            <p className="modal-s">Get Pro for unlimited generations across all 20 application types.</p>

            {/* EMAIL FIELD */}
            <label className="ml">Your email — so we know where to send your code</label>
            <input
              type="email"
              className="mi"
              placeholder="you@email.com"
              value={payEmail}
              onChange={e=>setPayEmail(e.target.value)}
              style={{marginBottom:16}}
            />

            {/* PAYMENT INFO */}
            <div className="vbox">
              <div className="vrow"><span className="vl">Amount</span><span className="vv">{PRICE}/month</span></div>
              <div className="vrow"><span className="vl">Pay to</span><span className="vv">@{VENMO}</span></div>
              <div className="vrow"><span className="vl">Venmo note</span><span className="vv">ResumeAI · {payEmail||"your@email.com"}</span></div>
            </div>
            <div className="steps">
              <div className="si"><div className="sn">1</div><div className="st">Enter your email above<small>We use this to send you your Pro code</small></div></div>
              <div className="si"><div className="sn">2</div><div className="st">Pay on Venmo — note auto-fills your email<small>So we can match your payment instantly</small></div></div>
              <div className="si"><div className="sn">3</div><div className="st">Get your code + enter it below<small>Pro activates instantly, stored in your account</small></div></div>
            </div>
            <button
              className="vbtn"
              disabled={!payEmail.includes("@")}
              style={!payEmail.includes("@")?{opacity:.4,cursor:"not-allowed"}:{}}
              onClick={()=>window.open("https://venmo.com/"+VENMO+"?txn=pay&amount=14.99&note="+encodeURIComponent("ResumeAI Pro - "+payEmail),"_blank")}
            >
              💙 Pay {PRICE} on Venmo
            </button>
            {!payEmail.includes("@") && <div style={{fontSize:11,color:"var(--warn)",textAlign:"center",marginTop:-4,marginBottom:8}}>Enter your email first to enable payment</div>}

            <div className="divider">already have a code?</div>

            {codeErr && <div className="modal-err">{codeErr}</div>}
            <div className="code-input-wrap">
              <input
                className="code-inp"
                placeholder="RAI-XXXXXXXX"
                value={code}
                onChange={e=>{setCode(e.target.value.toUpperCase());setCodeErr("");}}
                onKeyDown={e=>e.key==="Enter"&&handleCode()}
              />
              <button className="code-btn" onClick={handleCode}>Activate</button>
            </div>
            <div style={{fontSize:11,color:"var(--mut)",textAlign:"center"}}>
              Code sent to your email after payment is confirmed · usually within 1 hour
            </div>
          </div>
        </div>
      )}

      {toast && <div className={"toast "+(toast.type||"ok")}>{toast.msg}</div>}
    </>
  );
}
