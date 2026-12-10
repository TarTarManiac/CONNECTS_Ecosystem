/* =====================================================================
   CONNECTS knowledge platform: CONTENT FILE
   ---------------------------------------------------------------------
   This is the only file you need to touch to change what the platform
   shows. No build step: edit, save, refresh the browser.

   1. ACTORS        The options on the opening screen.
   2. CATEGORIES    Colour + label for each kind of node. The quick links
                    in the top-left corner are built from the categories
                    that have `quickLink: true`.
   3. MAPS          One mind map per actor. Every node can have:
                      title     (required) text on the map and modal title
                      category  one of the CATEGORIES keys (default "hub")
                      topic     tag the chatbot uses to find this node
                      summary   one line, shown under the modal title
                      body      the main text (use \n\n for a new paragraph)
                      link      URL of the full resource (optional)
                      linkLabel text on the link button (optional)
                      children  array of child nodes (optional)
                    Ids are generated automatically from the position in
                    the tree, so you never need to write one.
   4. BOT           The decision tree behind the chatbot. A step has a
                    `text` and `options`. An option either goes to another
                    step (`next`), finds a node by `topic`, or opens a
                    quick-link list by `category`. If the chosen actor has
                    no node with that topic, the bot shows the node with the
                    step's `fallbackTopic` instead.

   All links below point at placeholder pages on connects-research.nl.
   Replace them with the real URLs.
   ===================================================================== */

const SITE = "https://connects-research.nl";

window.CONNECTS_CONTENT = {

  /* ------------------------------------------------------------------ 1 */
  ACTORS: [
    { id: "course-coordinator", label: "Course coordinator",
      description: "You run a course or module and want to bring a societal or industry challenge into it." },
    { id: "program-director", label: "Program director",
      description: "You shape a whole programme and want collaboration with partners to be structural, not incidental." },
    { id: "external-stakeholder", label: "External stakeholder",
      description: "You represent a municipality, public body or community and want to work with students and staff." },
    { id: "company-stakeholder", label: "Company stakeholder",
      description: "You work for a company and want to bring a real business challenge to higher education." },
    { id: "ngo", label: "NGO",
      description: "You work for a non-profit and want students to contribute to your mission in a meaningful way." }
  ],

  /* ------------------------------------------------------------------ 2 */
  CATEGORIES: {
    hub:        { label: "Theme",              color: "#9aa7bd" },
    resource:   { label: "Resources",          color: "#2ec4b6", quickLink: true, url: SITE + "/resources" },
    snippet:    { label: "Learning snippets",  color: "#ffb347", quickLink: true, url: SITE + "/learning-snippets" },
    material:   { label: "Full learning materials", color: "#a78bfa", quickLink: true, url: SITE + "/learning-materials" },
    checklist:  { label: "Checklists",         color: "#7bd389", quickLink: true, url: SITE + "/checklists" },
    workbook:   { label: "Workbook",           color: "#ff7a85", quickLink: true, url: SITE + "/workbook" }
  },

  /* ------------------------------------------------------------------ 3 */
  MAPS: {

    /* ---------------------------------------------- Course coordinator */
    "course-coordinator": {
      title: "Course coordinator",
      topic: "overview",
      summary: "Bring a real-world challenge into your course.",
      body: "This map collects everything a course coordinator needs to set up, run and evaluate a course in collaboration with an external partner. Click a dot to unfold it; click the small i (or a dot without children) to read more.",
      link: SITE,
      children: [
        { title: "Getting started", topic: "getting-started",
          summary: "What collaborative, challenge-based teaching asks of you.",
          body: "Before you contact a partner, decide which learning outcomes the collaboration should serve and how much room your course has for an open-ended challenge.",
          children: [
            { title: "Why work with partners?", category: "snippet",
              summary: "A five-minute introduction.",
              body: "Students learn more when they work on problems that matter to someone outside the university. Partners gain fresh perspectives. This snippet explains the core idea and its limits.",
              link: SITE + "/learning-snippets/why-partners", linkLabel: "Watch the snippet" },
            { title: "Is my course ready?", category: "checklist", topic: "readiness",
              summary: "Ten questions to check before you start.",
              body: "Check timing, group size, assessment flexibility, supervision capacity and how you will handle confidentiality.",
              link: SITE + "/checklists/course-readiness", linkLabel: "Open the checklist" }
          ] },
        { title: "Working with partners", topic: "partnership",
          summary: "Find, agree with and keep good partners.",
          body: "Partnerships work best when expectations are explicit from the start and someone owns the relationship on both sides.",
          children: [
            { title: "Finding a partner", category: "resource", topic: "find-partner",
              summary: "Where to look and how to make the first contact.",
              body: "Use existing networks of your programme, the university's valorisation office and alumni. Start with a short conversation about mutual goals, not with a project plan.",
              link: SITE + "/resources/finding-partners" },
            { title: "Collaboration agreement", category: "checklist", topic: "agreements",
              summary: "What to put on paper.",
              body: "Cover deliverables, availability of the partner, intellectual property, confidentiality and what happens when the challenge changes mid-course.",
              link: SITE + "/checklists/collaboration-agreement", linkLabel: "Open the checklist" },
            { title: "Keeping partners engaged", category: "snippet", topic: "sustain",
              summary: "Small habits that make partners come back.",
              body: "Plan fixed touch points, share student output early and close every course with a short reflection meeting.",
              link: SITE + "/learning-snippets/engaged-partners", linkLabel: "Watch the snippet" }
          ] },
        { title: "Designing the course", topic: "design",
          summary: "Turn a partner's question into a learnable challenge.",
          body: "A good challenge is open enough for students to explore and concrete enough for a partner to use the outcome.",
          children: [
            { title: "Formulating the challenge", category: "material", topic: "challenge",
              summary: "Full module on challenge formulation.",
              body: "Work through scoping, stakeholder mapping and success criteria together with your partner.",
              link: SITE + "/learning-materials/challenge-formulation", linkLabel: "Open the module" },
            { title: "Roles and supervision", category: "resource", topic: "roles",
              summary: "Who does what during the course.",
              body: "Clarify the roles of lecturer, tutor, partner and student team. Decide who answers content questions and who handles process.",
              link: SITE + "/resources/roles" },
            { title: "Ethics, data and privacy", category: "checklist", topic: "ethics",
              summary: "Avoid surprises with data and people.",
              body: "Check whether students will collect personal data, need ethical approval or will work with vulnerable groups.",
              link: SITE + "/checklists/ethics-data", linkLabel: "Open the checklist" }
          ] },
        { title: "Assessment and impact", topic: "impact",
          summary: "Grade fairly and show what the collaboration achieved.",
          body: "Separate what you assess (student learning) from what the partner values (usable outcomes), and make both visible.",
          children: [
            { title: "Assessing student work", category: "material", topic: "assessment",
              summary: "Rubrics for process and product.",
              body: "Example rubrics that combine reflection, collaboration and the quality of the deliverable, including how to use partner feedback.",
              link: SITE + "/learning-materials/assessment", linkLabel: "Open the module" },
            { title: "Course evaluation", category: "resource", topic: "evaluation",
              summary: "Evaluate with students and partners.",
              body: "A short evaluation format with questions for students, the partner and yourself.",
              link: SITE + "/resources/course-evaluation" }
          ] },
        { title: "Course design workbook", category: "workbook", topic: "workbook",
          summary: "Step-by-step worksheets for your course.",
          body: "The workbook walks you through goals, partner, challenge, planning and assessment in eight worksheets you can fill in with your team.",
          link: SITE + "/workbook/course-coordinator", linkLabel: "Open the workbook" }
      ]
    },

    /* ------------------------------------------------ Program director */
    "program-director": {
      title: "Program director",
      topic: "overview",
      summary: "Make collaboration with society part of the programme.",
      body: "This map helps you embed partner collaboration across a programme: vision, curriculum, staff support, partnerships and quality assurance.",
      link: SITE,
      children: [
        { title: "Vision and strategy", topic: "getting-started",
          summary: "Why and where collaboration fits.",
          body: "Connect collaboration to the programme's profile and the institution's strategy so it survives changes in staff.",
          children: [
            { title: "Building a shared vision", category: "snippet",
              summary: "How other programmes started.",
              body: "Short examples of programmes that moved from single projects to a structural approach.",
              link: SITE + "/learning-snippets/shared-vision", linkLabel: "Watch the snippet" },
            { title: "Programme readiness scan", category: "checklist", topic: "readiness",
              summary: "Where does your programme stand?",
              body: "Score your programme on vision, curriculum, staff, partners and support to find the next step.",
              link: SITE + "/checklists/programme-readiness", linkLabel: "Open the checklist" }
          ] },
        { title: "Curriculum design", topic: "design",
          summary: "From one course to a learning line.",
          body: "Plan where in the curriculum students meet partners, and how complexity and autonomy grow over the years.",
          children: [
            { title: "Learning lines", category: "material", topic: "challenge",
              summary: "Designing a collaboration learning line.",
              body: "A full module on mapping courses, competences and partner contact across the programme.",
              link: SITE + "/learning-materials/learning-lines", linkLabel: "Open the module" },
            { title: "Ethics and data policy", category: "resource", topic: "ethics",
              summary: "Programme-level agreements.",
              body: "Templates for a programme-wide approach to data management, ethical review and confidentiality.",
              link: SITE + "/resources/ethics-policy" }
          ] },
        { title: "Staff and roles", topic: "roles",
          summary: "Support the people who do the work.",
          body: "Collaboration costs time. Make it visible in workload models and offer professional development.",
          children: [
            { title: "Roles in the programme", category: "resource", topic: "roles",
              summary: "Coordinator, liaison, lecturer, partner.",
              body: "An overview of roles that successful programmes create, with example task descriptions.",
              link: SITE + "/resources/programme-roles" },
            { title: "Staff development", category: "material",
              summary: "Training for lecturers.",
              body: "A training package on coaching student teams, managing partner expectations and assessing open-ended work.",
              link: SITE + "/learning-materials/staff-development", linkLabel: "Open the module" }
          ] },
        { title: "Partnership portfolio", topic: "partnership",
          summary: "Manage partners at programme level.",
          body: "Move from individual contacts to a portfolio of partners with different roles and time horizons.",
          children: [
            { title: "Finding strategic partners", category: "resource", topic: "find-partner",
              summary: "Map and prioritise partners.",
              body: "A method to map current partners and identify gaps in sectors, regions or societal themes.",
              link: SITE + "/resources/partner-portfolio" },
            { title: "Framework agreements", category: "checklist", topic: "agreements",
              summary: "Long-term agreements with partners.",
              body: "What a multi-year framework agreement covers and how it relates to course-level agreements.",
              link: SITE + "/checklists/framework-agreement", linkLabel: "Open the checklist" },
            { title: "Sustaining relationships", category: "snippet", topic: "sustain",
              summary: "Keep the network alive.",
              body: "Partner days, advisory boards and shared events keep the relationship warm between projects.",
              link: SITE + "/learning-snippets/sustaining", linkLabel: "Watch the snippet" }
          ] },
        { title: "Quality and impact", topic: "impact",
          summary: "Show what it delivers.",
          body: "Use accreditation-proof evidence of what collaboration adds for students, partners and society.",
          children: [
            { title: "Quality assurance", category: "resource", topic: "evaluation",
              summary: "Fit collaboration into your QA cycle.",
              body: "Indicators and evaluation moments that fit an existing PDCA cycle.",
              link: SITE + "/resources/quality-assurance" },
            { title: "Measuring impact", category: "material", topic: "impact-measure",
              summary: "Impact for partners and society.",
              body: "A module on impact pathways and simple measurement tools.",
              link: SITE + "/learning-materials/impact", linkLabel: "Open the module" }
          ] },
        { title: "Programme workbook", category: "workbook", topic: "workbook",
          summary: "Plan the programme-wide approach.",
          body: "Worksheets to draft your vision, learning line, roles and partner portfolio with your programme team.",
          link: SITE + "/workbook/program-director", linkLabel: "Open the workbook" }
      ]
    },

    /* -------------------------------------------- External stakeholder */
    "external-stakeholder": {
      title: "External stakeholder",
      topic: "overview",
      summary: "Work with students and staff on a public challenge.",
      body: "For municipalities, public bodies, schools, healthcare organisations and communities who want to bring a societal question to higher education.",
      link: SITE,
      children: [
        { title: "Getting started", topic: "getting-started",
          summary: "What working with education looks like.",
          body: "Students are learners, not consultants. Expect fresh ideas and research, and plan for an academic rhythm with holidays and exam weeks.",
          children: [
            { title: "What to expect", category: "snippet",
              summary: "A partner's view in five minutes.",
              body: "Partners explain what they put in, what they got out and what surprised them.",
              link: SITE + "/learning-snippets/what-to-expect", linkLabel: "Watch the snippet" },
            { title: "Are we ready?", category: "checklist", topic: "readiness",
              summary: "Check before you commit.",
              body: "Do you have a contact person with time, a question that can wait a semester, and access to the information students need?",
              link: SITE + "/checklists/partner-readiness", linkLabel: "Open the checklist" }
          ] },
        { title: "Setting up a collaboration", topic: "partnership",
          summary: "From first contact to agreement.",
          body: "Find the right programme, agree on scope and put the essentials on paper.",
          children: [
            { title: "Finding the right programme", category: "resource", topic: "find-partner",
              summary: "Match your question to a programme.",
              body: "How to find the programme whose students and timing fit your question, and who to contact first.",
              link: SITE + "/resources/finding-a-programme" },
            { title: "Making agreements", category: "checklist", topic: "agreements",
              summary: "The essentials of an agreement.",
              body: "Time commitment, data access, confidentiality, ownership of results and communication.",
              link: SITE + "/checklists/partner-agreement", linkLabel: "Open the checklist" }
          ] },
        { title: "Your challenge", topic: "design",
          summary: "Shape a question students can work on.",
          body: "A good challenge describes a real problem, its context and who is affected, without prescribing the solution.",
          children: [
            { title: "Writing a challenge brief", category: "material", topic: "challenge",
              summary: "From problem to brief.",
              body: "A module with examples of public-sector challenge briefs and a template.",
              link: SITE + "/learning-materials/challenge-brief", linkLabel: "Open the module" },
            { title: "Your role during the project", category: "resource", topic: "roles",
              summary: "How involved should you be?",
              body: "Typical moments for a partner: kick-off, interim feedback, final presentation. Some partners also co-assess.",
              link: SITE + "/resources/partner-role" },
            { title: "Citizens, data and ethics", category: "checklist", topic: "ethics",
              summary: "Working with residents and data.",
              body: "What to arrange when students interview residents or use municipal data.",
              link: SITE + "/checklists/citizens-data", linkLabel: "Open the checklist" }
          ] },
        { title: "Results and impact", topic: "impact",
          summary: "Use what students produce.",
          body: "Plan in advance how results land in your organisation and who picks them up.",
          children: [
            { title: "Giving feedback to students", category: "snippet", topic: "assessment",
              summary: "Feedback that helps learning.",
              body: "How to give honest, useful feedback at interim and final presentations.",
              link: SITE + "/learning-snippets/feedback", linkLabel: "Watch the snippet" },
            { title: "Using the results", category: "resource", topic: "impact-measure",
              summary: "From report to action.",
              body: "Ways to translate student work into policy notes, pilots or follow-up projects.",
              link: SITE + "/resources/using-results" },
            { title: "Keeping in touch", category: "snippet", topic: "sustain",
              summary: "Turn one project into a relationship.",
              body: "Reflect together after the project and agree on a next step.",
              link: SITE + "/learning-snippets/keeping-in-touch", linkLabel: "Watch the snippet" }
          ] },
        { title: "Partner workbook", category: "workbook", topic: "workbook",
          summary: "Prepare your challenge step by step.",
          body: "Worksheets to describe your organisation, your question, your resources and your expectations.",
          link: SITE + "/workbook/external-stakeholder", linkLabel: "Open the workbook" }
      ]
    },

    /* --------------------------------------------- Company stakeholder */
    "company-stakeholder": {
      title: "Company stakeholder",
      topic: "overview",
      summary: "Bring a business challenge to higher education.",
      body: "For companies that want to work with students on innovation, research or societal questions, and build relationships with future talent.",
      link: SITE,
      children: [
        { title: "Getting started", topic: "getting-started",
          summary: "Business value and realistic expectations.",
          body: "Collaboration with education brings new perspectives, early talent contact and research capacity. It is not a replacement for a consultancy assignment.",
          children: [
            { title: "The business case", category: "snippet",
              summary: "What's in it for a company?",
              body: "Companies share why they keep working with students: talent, innovation and reputation.",
              link: SITE + "/learning-snippets/business-case", linkLabel: "Watch the snippet" },
            { title: "Readiness check", category: "checklist", topic: "readiness",
              summary: "Can your team support students?",
              body: "Check sponsor support, contact time, information access and internal follow-up.",
              link: SITE + "/checklists/company-readiness", linkLabel: "Open the checklist" }
          ] },
        { title: "Setting up a collaboration", topic: "partnership",
          summary: "Contracts, IP and confidentiality.",
          body: "Agree early on ownership of results and confidentiality, so students can still be assessed on their work.",
          children: [
            { title: "Finding a programme", category: "resource", topic: "find-partner",
              summary: "Which programme fits your question?",
              body: "Match the discipline, level and timing of a programme to your challenge.",
              link: SITE + "/resources/company-matching" },
            { title: "IP and confidentiality", category: "checklist", topic: "agreements",
              summary: "What to agree on ownership.",
              body: "Options for intellectual property and non-disclosure that work for companies and still allow assessment and publication.",
              link: SITE + "/checklists/ip-confidentiality", linkLabel: "Open the checklist" },
            { title: "Long-term partnership", category: "resource", topic: "sustain",
              summary: "Beyond a single project.",
              body: "Guest lectures, internships, research chairs and multi-year agreements.",
              link: SITE + "/resources/long-term-partnership" }
          ] },
        { title: "Your challenge", topic: "design",
          summary: "Frame a challenge that works for learning.",
          body: "Open questions with real stakes work best. Avoid tasks with a single correct answer or a fixed deliverable.",
          children: [
            { title: "Framing the business challenge", category: "material", topic: "challenge",
              summary: "Module on challenge framing.",
              body: "Learn how to turn a business question into a challenge brief, with company examples.",
              link: SITE + "/learning-materials/business-challenge", linkLabel: "Open the module" },
            { title: "Roles and time investment", category: "resource", topic: "roles",
              summary: "How much time does it take?",
              body: "Typical time investment per phase for a company contact person and subject experts.",
              link: SITE + "/resources/company-roles" },
            { title: "Responsible innovation", category: "snippet", topic: "ethics",
              summary: "Ethics in company challenges.",
              body: "How to handle customer data, commercial interests and societal effects in student projects.",
              link: SITE + "/learning-snippets/responsible-innovation", linkLabel: "Watch the snippet" }
          ] },
        { title: "Results and value", topic: "impact",
          summary: "Make the outcome count.",
          body: "Plan how you will test or implement ideas, and how you will measure the value of the collaboration.",
          children: [
            { title: "Feedback and co-assessment", category: "resource", topic: "assessment",
              summary: "Your role in assessment.",
              body: "How company experts can give feedback and, where the programme allows, contribute to assessment.",
              link: SITE + "/resources/co-assessment" },
            { title: "Measuring value", category: "material", topic: "impact-measure",
              summary: "Track what the collaboration delivers.",
              body: "A simple framework for innovation, talent and societal value.",
              link: SITE + "/learning-materials/measuring-value", linkLabel: "Open the module" }
          ] },
        { title: "Company workbook", category: "workbook", topic: "workbook",
          summary: "Prepare your collaboration.",
          body: "Worksheets for your business case, challenge brief, agreements and internal follow-up.",
          link: SITE + "/workbook/company", linkLabel: "Open the workbook" }
      ]
    },

    /* ------------------------------------------------------------- NGO */
    "ngo": {
      title: "NGO",
      topic: "overview",
      summary: "Let students contribute to your mission.",
      body: "For non-profits and civil society organisations that want to work with students while protecting their mission, beneficiaries and limited staff time.",
      link: SITE,
      children: [
        { title: "Getting started", topic: "getting-started",
          summary: "Is collaboration right for you?",
          body: "Student projects can add research and creativity, but ask for supervision time. Start small with a clear question.",
          children: [
            { title: "Stories from NGOs", category: "snippet",
              summary: "What other NGOs learned.",
              body: "Short stories from NGOs about first projects, pitfalls and successes.",
              link: SITE + "/learning-snippets/ngo-stories", linkLabel: "Watch the snippet" },
            { title: "Capacity check", category: "checklist", topic: "readiness",
              summary: "Can you support a student team?",
              body: "Check staff time, volunteer involvement, access to beneficiaries and data.",
              link: SITE + "/checklists/ngo-capacity", linkLabel: "Open the checklist" }
          ] },
        { title: "Setting up a collaboration", topic: "partnership",
          summary: "Find a programme and agree on terms.",
          body: "Find a programme with matching values and timing, and agree on what students may and may not do.",
          children: [
            { title: "Finding a programme", category: "resource", topic: "find-partner",
              summary: "Where to start.",
              body: "Community service learning offices, science shops and programme coordinators are good first contacts.",
              link: SITE + "/resources/ngo-finding" },
            { title: "Agreements and values", category: "checklist", topic: "agreements",
              summary: "Protect your mission.",
              body: "Agree on communication, the use of your name, ownership of results and how students represent your organisation.",
              link: SITE + "/checklists/ngo-agreement", linkLabel: "Open the checklist" },
            { title: "Building a lasting relationship", category: "snippet", topic: "sustain",
              summary: "From project to partnership.",
              body: "Ideas for returning projects, shared research agendas and volunteering by alumni.",
              link: SITE + "/learning-snippets/lasting-relationship", linkLabel: "Watch the snippet" }
          ] },
        { title: "Your challenge", topic: "design",
          summary: "A question that serves your mission.",
          body: "Choose a question where student work adds value even if the result is not perfect.",
          children: [
            { title: "Writing a challenge", category: "material", topic: "challenge",
              summary: "Module for NGOs.",
              body: "From mission to question to brief, with NGO examples.",
              link: SITE + "/learning-materials/ngo-challenge", linkLabel: "Open the module" },
            { title: "Roles and supervision", category: "resource", topic: "roles",
              summary: "Who guides the students?",
              body: "What the NGO, the lecturer and the students each take responsibility for.",
              link: SITE + "/resources/ngo-roles" },
            { title: "Vulnerable groups and ethics", category: "checklist", topic: "ethics",
              summary: "Protect the people you serve.",
              body: "What to arrange when students meet beneficiaries, including consent, safeguarding and data.",
              link: SITE + "/checklists/vulnerable-groups", linkLabel: "Open the checklist" }
          ] },
        { title: "Results and impact", topic: "impact",
          summary: "Make results useful for your mission.",
          body: "Agree on formats you can actually use, such as a short advice, a toolkit or a campaign idea.",
          children: [
            { title: "Feedback to students", category: "snippet", topic: "assessment",
              summary: "Helping students learn.",
              body: "How to share your perspective in feedback moments.",
              link: SITE + "/learning-snippets/ngo-feedback", linkLabel: "Watch the snippet" },
            { title: "Social impact", category: "resource", topic: "impact-measure",
              summary: "Show what changed.",
              body: "Simple ways to record social impact for your board and funders.",
              link: SITE + "/resources/social-impact" },
            { title: "Evaluating together", category: "resource", topic: "evaluation",
              summary: "Look back with the programme.",
              body: "A short joint evaluation format for NGO, lecturer and students.",
              link: SITE + "/resources/ngo-evaluation" }
          ] },
        { title: "NGO workbook", category: "workbook", topic: "workbook",
          summary: "Prepare your project.",
          body: "Worksheets for your mission fit, challenge, capacity and agreements.",
          link: SITE + "/workbook/ngo", linkLabel: "Open the workbook" }
      ]
    }
  },

  /* ------------------------------------------------------------------ 4 */
  BOT: {
    greeting: "Hi! I'll help you find the right information. What are you looking for?",
    start: "start",
    steps: {
      start: {
        text: "What are you looking for?",
        options: [
          { label: "I'm new, where do I start?", next: "new" },
          { label: "Setting up a collaboration", next: "collab" },
          { label: "Designing a project or course", next: "design" },
          { label: "Results, assessment and impact", next: "impact" },
          { label: "Templates and practical tools", next: "tools" }
        ]
      },
      new: {
        fallbackTopic: "getting-started",
        text: "Do you want a quick overview or check if you're ready?",
        options: [
          { label: "A quick overview", topic: "getting-started" },
          { label: "Check if I'm ready", topic: "readiness" },
          { label: "Show me the whole map", topic: "overview" }
        ]
      },
      collab: {
        fallbackTopic: "partnership",
        text: "Which stage of the collaboration are you in?",
        options: [
          { label: "Looking for a partner", topic: "find-partner" },
          { label: "Making agreements", topic: "agreements" },
          { label: "Keeping it going", topic: "sustain" }
        ]
      },
      design: {
        fallbackTopic: "design",
        text: "What do you need help with?",
        options: [
          { label: "Formulating the challenge", topic: "challenge" },
          { label: "Roles and responsibilities", topic: "roles" },
          { label: "Ethics, data and privacy", topic: "ethics" }
        ]
      },
      impact: {
        fallbackTopic: "impact",
        text: "Which of these fits best?",
        options: [
          { label: "Assessment and feedback", topic: "assessment" },
          { label: "Measuring impact", topic: "impact-measure" },
          { label: "Evaluation and quality", topic: "evaluation" }
        ]
      },
      tools: {
        fallbackTopic: "overview",
        text: "Which kind of tool?",
        options: [
          { label: "The workbook", topic: "workbook" },
          { label: "Checklists", category: "checklist" },
          { label: "Learning snippets", category: "snippet" },
          { label: "Full learning materials", category: "material" }
        ]
      }
    }
  }
};
