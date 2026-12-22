MASTER PROMPT — elevateBox
1. Project Overview
Act as a senior full-stack engineer, AI engineer, system architect and professional UI/UX designer.

Build a production-quality AI Voice Interviewer Platform named elevateBox.

elevateBox is an AI-powered recruitment platform that conducts intelligent, natural and structured first-round technical and non-technical interviews.

The platform should allow recruiters to create customised interviews, invite candidates through email, conduct real-time AI voice interviews and receive detailed, evidence-based candidate evaluation reports.

The platform must have two primary user roles:
- Candidate
- Recruiter
Follow the exact product workflow described below. Do not introduce additional user-facing features, unnecessary configuration options, dashboard sections or intermediate steps beyond the specified requirements.

Additional engineering implementations necessary for reliability, scalability, security and performance are permitted.
2. Original Gnani Assignment Requirements
The following are the original assignment requirements provided by Gnani. These must guide every engineering and product decision.
Full-Stack + AI Engineer (FTE) Assignment
Recruiting teams spend hundreds of hours on repetitive first-round technical screens that are inconsistent, hard to schedule, and difficult to audit.

Build an AI Voice Interviewer Platform that conducts structured, natural first-round voice interviews at scale and produces hiring evaluations hiring managers can genuinely trust.
Product Requirements
Hiring Team Workflow

Recruiters can set up an interview around a role and evaluation criteria, share an interview link, and review completed interviews to make confident advance/reject decisions.

Prioritize candidate interview and evaluation quality; keep the recruiter side minimal.

Natural Candidate Experience

Candidates must know they're speaking with an AI and consent before recording begins.

The session should feel like a responsive, realistic live voice conversation—staying within a time budget, knowing when to probe deeper vs. move on, and handling real-world disruptions gracefully (talking over the interviewer, dropped connections/refreshes, or server redeploys mid-interview).

Trustworthy Evaluations

Hiring managers will only adopt AI screening if assessments are fair, hard for candidates to game, and clearly backed by what the candidate actually said.

Operational Readiness

Provide visibility into conversation quality and responsiveness, on a foundation that can evolve to 10,000+ concurrent interviews.
Stack Expectations
Build with TypeScript / React / Next.js, Python / FastAPI, PostgreSQL or MongoDB, an AI agent framework, and real-time voice.

Use Gnani's STT and TTS models (free credits on signup) with any LLM you prefer; if you hit a blocker with Gnani's models, fall back to your preferred STT/TTS provider and note why.

Scope pragmatically—we value product and engineering judgment over bloated features.
3. Technology Stack
Use the following technology stack.
Component	Technology
Frontend	Next.js, React, TypeScript
Styling	Tailwind CSS
Animations	Framer Motion / Motion
UI Components	Customised shadcn/ui
Icons	Lucide React
Backend	Python, FastAPI
Database	PostgreSQL
ORM	SQLAlchemy
AI Agent Framework	Google ADK
Speech-to-Text	Gnani STT
Text-to-Speech	Gnani TTS
LLM	Gemini or another suitable low-latency LLM
Real-time Communication	WebSockets
Authentication	Google OAuth
Session Management	Redis and PostgreSQL
File Storage	S3-compatible storage
Email Service	Resend or equivalent
GitHub Integration	GitHub REST API
Audio Processing	Web Audio API
Monitoring	OpenTelemetry and structured logging
Containerisation	Docker
Gnani Integration
Gnani STT and TTS must be the primary speech providers.
- Refer to official Gnani documentation before implementation.
- Do not invent API endpoints or authentication methods.
- Use streaming capabilities wherever supported.
- Optimise speech processing for minimum latency.
- Implement modular speech provider interfaces.
- Use an alternative provider only when a genuine blocker occurs.
- Document the exact reason for any fallback.
- Never expose API credentials on the frontend.
4. UI/UX Design Requirements
The entire application must look like a premium, professionally designed SaaS product built by an experienced industry-level development team.

The frontend should have a distinctive visual identity and should not resemble a generic AI-generated website.
Design Inspiration
- Linear — Dashboard structure and navigation.
- Stripe — Data presentation and visual hierarchy.
- Vercel — Typography and spacing.
- Google Meet — Device setup and camera preview.
- ChatGPT Voice Mode — Voice interaction animations.
Use these products as inspiration while creating an original design for elevateBox.
Visual Identity
The product name must be written exactly as elevateBox, maintaining the lowercase “e” and uppercase “B”.

Create a minimal, original logo and consistent brand identity.
Colour Palette
Element	Colour
Primary background	#FAFAFA
Card background	#FFFFFF
Primary text	#171717
Secondary text	#737373
Primary accent	#315CE8
Border	#E5E7EB
Success	#16A34A
Warning	#D97706
Error	#DC2626
Use Geist or Inter for typography.
Animation Requirements
Implement high-quality, meaningful animations throughout the platform.
- Smooth page transitions.
- Animated landing page elements.
- Interactive button states.
- Subtle hover effects.
- Animated dashboard counters.
- Smooth form transitions.
- Animated interview timeline.
- Animated marks distribution.
- Skeleton loading states.
- Real-time AI voice animations.
- Candidate microphone animations.
- Animated progress indicators.
- Smooth modal transitions.
- Interview completion animations.
- Reconnection animations.
Animations should be smooth, performant and consistent. Support reduced-motion preferences.
Strict Design Restrictions
Avoid:
- Generic AI-generated layouts.
- Excessive gradients.
- Unnecessary glassmorphism.
- Random floating objects.
- Excessively rounded components.
- Neon glowing borders.
- Excessive purple colouring.
- Unnecessary emojis.
- Oversized dashboard headings.
- Repetitive card layouts.
- Fake statistics.
- Fake testimonials.
- Unnecessary dashboard features.
- Non-functional buttons.
Every component should have a clear purpose.
5. Complete Application Workflow
#chatgpt-mermaid-_r_29b_{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:14px;fill:rgb(255, 255, 255);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-_r_29b_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_29b_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_29b_ .error-icon{fill:rgba(255, 255, 255, 0.03137254901960784);}#chatgpt-mermaid-_r_29b_ .error-text{fill:rgb(255, 255, 255);stroke:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29b_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-_r_29b_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-_r_29b_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-_r_29b_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-_r_29b_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-_r_29b_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-_r_29b_ .marker{fill:rgba(255, 255, 255, 0.4980392156862745);stroke:rgba(255, 255, 255, 0.4980392156862745);}#chatgpt-mermaid-_r_29b_ .marker.cross{stroke:rgba(255, 255, 255, 0.4980392156862745);}#chatgpt-mermaid-_r_29b_ svg{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:14px;}#chatgpt-mermaid-_r_29b_ p{margin:0;}#chatgpt-mermaid-_r_29b_ .label{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29b_ .cluster-label text{fill:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29b_ .cluster-label span{color:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29b_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-_r_29b_ .label text,#chatgpt-mermaid-_r_29b_ span{fill:rgb(255, 255, 255);color:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29b_ .node rect,#chatgpt-mermaid-_r_29b_ .node circle,#chatgpt-mermaid-_r_29b_ .node ellipse,#chatgpt-mermaid-_r_29b_ .node polygon,#chatgpt-mermaid-_r_29b_ .node path{fill:rgb(26, 40, 61);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-_r_29b_ .rough-node .label text,#chatgpt-mermaid-_r_29b_ .node .label text,#chatgpt-mermaid-_r_29b_ .image-shape .label,#chatgpt-mermaid-_r_29b_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-_r_29b_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-_r_29b_ .rough-node .label,#chatgpt-mermaid-_r_29b_ .node .label,#chatgpt-mermaid-_r_29b_ .image-shape .label,#chatgpt-mermaid-_r_29b_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-_r_29b_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-_r_29b_ .root .anchor path{fill:rgba(255, 255, 255, 0.4980392156862745)!important;stroke-width:0;stroke:rgba(255, 255, 255, 0.4980392156862745);}#chatgpt-mermaid-_r_29b_ .arrowheadPath{fill:rgba(255, 255, 255, 0.4980392156862745);}#chatgpt-mermaid-_r_29b_ .edgePath .path{stroke:rgba(255, 255, 255, 0.4980392156862745);stroke-width:1px;}#chatgpt-mermaid-_r_29b_ .flowchart-link{stroke:rgba(255, 255, 255, 0.4980392156862745);fill:none;}#chatgpt-mermaid-_r_29b_ .edgeLabel{background-color:rgba(24, 24, 24, 1);text-align:center;}#chatgpt-mermaid-_r_29b_ .edgeLabel p{background-color:rgba(24, 24, 24, 1);}#chatgpt-mermaid-_r_29b_ .edgeLabel rect{opacity:0.5;background-color:rgba(24, 24, 24, 1);fill:rgba(24, 24, 24, 1);}#chatgpt-mermaid-_r_29b_ .labelBkg{background-color:rgba(24, 24, 24, 0.5);}#chatgpt-mermaid-_r_29b_ .cluster rect{fill:rgba(255, 255, 255, 0.03137254901960784);stroke:rgba(255, 255, 255, 0.082);stroke-width:1px;}#chatgpt-mermaid-_r_29b_ .cluster text{fill:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29b_ .cluster span{color:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29b_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:12px;background:rgba(255, 255, 255, 0.03137254901960784);border:1px solid rgba(255, 255, 255, 0.082);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-_r_29b_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29b_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-_r_29b_ .icon-shape,#chatgpt-mermaid-_r_29b_ .image-shape{background-color:rgba(24, 24, 24, 1);text-align:center;}#chatgpt-mermaid-_r_29b_ .icon-shape p,#chatgpt-mermaid-_r_29b_ .image-shape p{background-color:rgba(24, 24, 24, 1);padding:2px;}#chatgpt-mermaid-_r_29b_ .icon-shape .label rect,#chatgpt-mermaid-_r_29b_ .image-shape .label rect{opacity:0.5;background-color:rgba(24, 24, 24, 1);fill:rgba(24, 24, 24, 1);}#chatgpt-mermaid-_r_29b_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-_r_29b_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-_r_29b_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-_r_29b_ [data-look="neo"].node rect,#chatgpt-mermaid-_r_29b_ [data-look="neo"].cluster rect,#chatgpt-mermaid-_r_29b_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-_r_29b_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_29b_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-_r_29b_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-_r_29b_-gradient);stroke-width:1px;}#chatgpt-mermaid-_r_29b_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_29b_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-_r_29b_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-_r_29b_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_29b_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-_r_29b_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-_r_29b_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_29b_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-_r_29b_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_29b_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_29b_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_29b_ .node tspan[font-weight="normal"],#chatgpt-mermaid-_r_29b_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-_r_29b_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-_r_29b_ .node rect,#chatgpt-mermaid-_r_29b_ .node circle,#chatgpt-mermaid-_r_29b_ .node ellipse,#chatgpt-mermaid-_r_29b_ .node polygon,#chatgpt-mermaid-_r_29b_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-_r_29b_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-_r_29b_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-_r_29b_ .edgePaths .flowchart-link{stroke:rgba(255, 255, 255, 0.498);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-_r_29b_ .marker{fill:rgba(255, 255, 255, 0.498);stroke:rgba(255, 255, 255, 0.498);}#chatgpt-mermaid-_r_29b_ :root{--mermaid-font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;}elevateBox Landing PageRecruiterCandidateGoogle AuthenticationRecruiter DashboardCreate InterviewTechnical or Non-TechnicalJob ConfigurationInterview BlueprintSend Email InvitationGoogle AuthenticationCandidate DashboardStart InterviewDevice CheckResume and GitHubConsentAI Voice InterviewInterview CompletedEvaluation and Summary
6. Landing Page
Create a visually attractive, modern and animated landing page explaining what elevateBox does.

The landing page should clearly communicate that elevateBox conducts both technical and non-technical AI-powered interviews.
Hero Section
Headline
Interviews that go beyond the resume.

Subheading
elevateBox conducts intelligent, personalised technical and non-technical interviews, helping recruiters understand what candidates actually know.

Provide exactly two primary CTA buttons:
- Candidate
- Recruiter
Include a premium animated demonstration of an AI voice interview using an interactive waveform, realistic interview question and voice animation.

The landing page should communicate:
- Technical interviews.
- Non-technical interviews.
- Personalised project-based questioning.
- Natural AI voice conversations.
- Transparent candidate evaluations.
Keep the landing page minimal, elegant and conversion-focused.
7. Authentication
Implement Google Authentication for both candidates and recruiters.
Recruiter
Landing Page → Recruiter → Google Authentication → Recruiter Dashboard
Candidate
Landing Page → Candidate → Google Authentication → Candidate Dashboard
Requirements
- Secure Google OAuth authentication.
- Role-based access control.
- Persistent authenticated sessions.
- Protected frontend and backend routes.
- Interview invitations associated with verified email addresses.
- Secure interview invitation links.
- Recruiters cannot access interviews belonging to other organisations.
- Candidates cannot access other candidates' interviews.
8. Recruiter Dashboard
The recruiter dashboard must be minimal, professional and easy to navigate.

The first and most prominent action should be:
+ Create Interview
The dashboard should contain the following sections.
Pending Interviews
Show candidates who have been invited but have not completed their interviews.
Completed Interviews
Show candidates who have successfully completed their interviews.
Awaiting Review
Show completed interviews where the evaluation report is available and the recruiter needs to decide whether the candidate should proceed to the next round.

Display relevant information including:
- Candidate name.
- Job role.
- Interview type.
- Interview deadline.
- Interview status.
- Evaluation score, when available.
- AI-assisted recommendation, when available.
- View report button.
Keep the recruiter dashboard uncluttered.

Do not add unnecessary analytics, candidate management modules, scheduling systems or additional recruitment features.
9. Create Interview
When the recruiter clicks Create Interview, open a professionally designed multi-step form.
Step 1 — Select Interview Type
Provide exactly two options.
Technical Interview
For technical and engineering roles.
Non-Technical Interview
For business, management and other non-technical roles.

Do not include a hybrid interview option.
Step 2 — Interview Configuration
Include only the following configuration fields.
1. Job Role
A text input where the recruiter enters the job role.

Examples:
- Full Stack Developer
- Backend Developer
- AI Engineer
- HR Executive
- Marketing Executive
- Operations Manager
2. Experience Level
Provide exactly three options:
- Fresher
- Mid-Level
- Senior
3. Job Description
Provide two input methods:
- Paste job description as text.
- Upload job description as PDF.
Extract text from the uploaded PDF and use it to understand the role, responsibilities, required skills and evaluation criteria.
4. Interview Duration
Provide exactly the following options:
- 5 minutes
- 10 minutes
- 15 minutes
- 20 minutes
- 30 minutes
5. GitHub Requirement
Display this option only when the recruiter selects a technical interview.

Provide a toggle:
Request GitHub profile from the candidate

When enabled, the candidate will be required to provide their GitHub profile and select relevant projects during the pre-interview process.

When disabled, skip GitHub-related requirements.

Do not display GitHub configuration for non-technical interviews.
6. Interview Deadline
Allow the recruiter to select the interview deadline using a date and time picker.

Candidates must complete their interview within the configured deadline.
10. AI-Generated Interview Blueprint
Once the recruiter provides the interview configuration, analyse the following:
- Job role.
- Experience level.
- Job description.
- Interview type.
- Interview duration.
- GitHub requirement.
Automatically generate a structured interview blueprint.

Before sending the invitation email, display the complete interview plan, including the time division and marks distribution.
Example — Technical Interview
Job Role: Full Stack Developer

Duration: 30 minutes
Interview Section	Duration	Marks
Introduction	2 min	0
Resume Discussion	4 min	10
GitHub Project Discussion	7 min	25
Technical Concepts	7 min	25
Problem Solving	5 min	20
System Design	4 min	20
Closing	1 min	0
Total	30 min	100
If GitHub is disabled, redistribute that time and weightage to other relevant sections.
Example — Non-Technical Interview
Job Role: HR Executive

Duration: 30 minutes
Interview Section	Duration	Marks
Introduction	2 min	0
Resume Discussion	4 min	10
HR Domain Knowledge	7 min	25
Situational Judgement	6 min	25
Employee Relations	5 min	20
Problem Solving	5 min	20
Closing	1 min	0
Total	30 min	100
These are examples only. Generate interview sections dynamically according to the job role and job description.
Recruiter Controls
Allow the recruiter to:
- Add an interview section.
- Remove an interview section.
- Modify section names.
- Modify allotted time.
- Modify marks distribution.
Whenever a section is modified, update the total duration and marks dynamically.
Validation
- Total interview duration must match the selected duration.
- Total marks must equal 100.
- Sections must be relevant to the selected role.
- Short interviews must contain fewer, higher-priority sections.
- Introduction and closing should remain unscored.
Display the interview blueprint using a visually appealing animated timeline and editable marks distribution.
11. Candidate Email and Invitation
Below the interview blueprint, provide a candidate email input field.

The recruiter enters the candidate's email address and clicks:

Send Interview Invitation

The platform should automatically:
1. Generate a unique interview link.
2. Associate the interview with the candidate's email address.
3. Send a professionally designed invitation email.
4. Display the interview in the candidate's dashboard.
5. Update the recruiter dashboard.
The email should contain:
- Company name.
- Job role.
- Interview type.
- Interview duration.
- Interview deadline.
- Resume requirement.
- GitHub requirement, if applicable.
- Interview link.
Use the recruiter organisation's stored company information wherever required.

Do not add bulk invitations, CSV upload, custom email builders or scheduling features.
12. Candidate Dashboard
After Google Authentication, the candidate should see all interviews associated with their verified email address.

The candidate dashboard should contain exactly two primary sections.
1. Upcoming Interviews
Display interviews that the candidate has been invited to and has not yet completed.
2. Completed Interviews
Display interviews that the candidate has successfully completed.
Interview Card
Each interview card should contain:
- Company name.
- Job role.
- Interview duration.
- Interview deadline.
- Interview type.
- GitHub requirement, if applicable.
- Start Interview button.
If an interview was interrupted, replace the Start Interview button with a Resume Interview button.

If the deadline has passed, disable the start action and display an expired status.
Empty State
If no recruiter has assigned an interview to the candidate, display:
No recruiter has assigned you an interview yet. Once you receive an invitation, your interview will appear here.

Do not display recruiter evaluation reports, internal scores or hiring recommendations to candidates.
13. Pre-Interview Screen
When a candidate clicks Start Interview, open a guided preparation process.

The preparation process should contain exactly three stages.
1. Device and environment check.
2. Candidate details and project selection.
3. Consent.
Stage 1 — Device and Environment Check
Create a professional preparation screen inspired by modern video conferencing applications.

Display a live candidate camera preview alongside device checks.
Microphone Test
- Request microphone permission.
- Detect microphone availability.
- Display real-time microphone activity.
- Show whether the microphone is functioning correctly.
Speaker Test
- Play a sample audio.
- Allow the candidate to confirm whether they can hear it.
Internet Connectivity Test
- Check internet availability.
- Measure connection responsiveness.
- Display connection stability.
Background Noise Check
- Measure ambient noise levels.
- Display whether the environment is suitable for an interview.
- Suggest moving to a quieter location when necessary.
Camera
- Request camera permission.
- Display live camera preview.
- Verify that the camera is functioning.
- Require the camera to be enabled before continuing.
The camera is used only to provide a normal video interview experience.

Do not implement:
- Facial recognition.
- Emotion detection.
- Eye tracking.
- Gaze analysis.
- Confidence detection.
- Facial expression scoring.
- Video-based cheating detection.
- Video recording.
Device testing should happen locally without uploading or retaining test audio and video.

Use animated status indicators for checking, successful checks, warnings and failures.
Stage 2 — Candidate Details
Collect the candidate's resume and GitHub profile when applicable.
Resume
Allow the candidate to upload their resume as a PDF.

Extract:
- Education.
- Technical or professional skills.
- Projects.
- Work experience.
- Responsibilities.
- Achievements.
Use this information to personalise interview questions.
GitHub Integration
Display this section only when:
- The interview is technical.
- The recruiter has enabled the GitHub requirement.
The candidate provides their GitHub profile URL.

The platform should automatically:
1. Validate the GitHub profile.
2. Fetch available public repositories.
3. Display repositories in a clean, selectable interface.
4. Allow the candidate to select any two projects.
5. Analyse the two selected projects.
6. Provide relevant project context to the AI interviewer.
Repository Cards
Each repository card should display:
- Repository name.
- Repository description.
- Primary programming language.
- Relevant technologies, where identifiable.
- Selection indicator.
Display a dynamic selection counter.
1 of 2 projects selected

The candidate should select two projects when available. Handle profiles with fewer than two available projects gracefully without inventing project information.
GitHub Repository Analysis
Analyse relevant information from:
- README files.
- Folder structure.
- Technology stack.
- Dependency files.
- Relevant source code.
- Architecture.
- Implementation decisions.
- Candidate contributions where reliably identifiable.
The AI should understand the selected projects sufficiently to ask intelligent and specific questions.

Do not execute repository code.
Example
Suppose the candidate selects an AI Phone Caller project built using Node.js, Redis and QStash.

The AI could ask:
I noticed that you've used QStash for scheduling callbacks. Why did you choose it over a traditional cron job?

Depending on the candidate's response, the AI could ask:
How would you prevent duplicate calls if the same scheduled event was delivered twice?

The objective is to evaluate genuine project understanding and individual contributions.

Do not score candidates based on GitHub followers, stars or commit counts.
Stage 3 — Consent Screen
Before entering the AI interview room, display a dedicated consent screen.

Clearly inform the candidate that:
- They will be interacting with an AI interviewer.
- Their interview audio will be recorded.
- Their responses will be transcribed.
- Their responses will be evaluated.
- The hiring team will receive an interview evaluation report.
- Their camera will remain enabled as a local preview.
- Their camera footage will not be recorded or analysed.
- Interview data will be retained according to the displayed retention policy.
Provide explicit consent checkboxes.

The Begin Interview button must remain disabled until the candidate provides the necessary consent.

Store the consent timestamp and consent version.

Never begin interview recording before consent.
14. AI Voice Interview Room
This is the most important part of the application.

The interview room should feel premium, immersive, professional and distraction-free.

The candidate should feel as though they are participating in a natural, live conversation.
Interview Room Layout
Top Section
- elevateBox logo.
- Company name.
- Job role.
- Remaining interview time.
- Internet connection status.
- Recording indicator.
Main Section
- Large animated AI voice visualisation.
- Current AI question.
- AI speaking and listening state.
- Candidate camera preview.
- Candidate voice activity animation.
- Current interview section.
- Interview progress.
Bottom Section
- Microphone control.
- Camera status.
- End Interview button.
Require confirmation before manually ending an interview.

Keep the controls minimal.

Do not add unnecessary chat boxes, coding editors, question navigation panels, live candidate transcripts or additional interview modes.
14.1 AI Voice Animation
Create a premium animated AI voice visualisation using Canvas, Web Audio API, SVG or WebGL.

The animation should respond to actual AI audio amplitude and frequency.
AI State	Animation
Idle	Gentle breathing animation
Speaking	Dynamic flowing waveform
Listening	Smooth, calm movement
Thinking	Subtle processing animation
Interrupted	Immediate reduction in animation
Reconnecting	Smooth recovery animation
Completed	Interview completion transition
The animation must feel fluid and natural.

Do not use a static image or a continuously looping animation unrelated to actual audio activity.
14.2 AI Captions — Strict Requirement
Only the AI interviewer's spoken content should be displayed as captions.

Whenever the AI asks a question:
- Display the question on the screen.
- Reveal the text naturally in synchronisation with AI speech.
- Keep the complete question visible after the AI finishes speaking.
- Keep the same question visible while the candidate is answering.
- Keep the question visible while the AI processes the candidate's response.
- Replace the previous question only when the next question arrives.
- Preserve the current question during interruptions and reconnections.
Example
The AI asks:
Can you explain how you implemented authentication in your project?

The complete question should remain visible throughout the candidate's response.

When the AI asks the next question, smoothly transition to the new question.

Never display candidate captions inside the interview room.

Candidate speech should be transcribed internally for interview intelligence and evaluation purposes only.
14.3 Candidate Voice Animation
Implement a separate animated voice indicator for the candidate.

When the candidate speaks:
- Display a real-time voice waveform.
- Animate according to actual microphone input.
- Show whether the microphone is active.
- Visually indicate when the candidate stops speaking.
The candidate's spoken words must never be displayed as captions.

The candidate should only see their voice activity animation and camera preview.
14.4 Candidate Camera
The candidate must keep their camera enabled during the interview.

Display their live camera feed in a small, professionally positioned video preview.

If the camera disconnects, provide a recovery prompt.

The camera serves only as part of the visual interview experience.

Do not use camera data for evaluation, recording, surveillance or behavioural analysis.
15. AI Interview Intelligence
Use Google ADK to implement a structured, stateful and context-aware AI interview agent.

The AI interviewer should have access to:
- Job role.
- Job description.
- Experience level.
- Interview type.
- Interview blueprint.
- Interview duration.
- Candidate resume.
- Selected GitHub projects, when applicable.
- Previous questions.
- Candidate responses.
- Remaining interview time.
- Evaluation criteria.
Interview Behaviour
The AI should:
- Introduce itself professionally.
- Clearly identify itself as an AI interviewer.
- Ask one question at a time.
- Maintain a natural conversational tone.
- Ask personalised questions.
- Ask intelligent follow-up questions.
- Avoid unnecessarily repeating questions.
- Adapt question difficulty to the experience level and demonstrated understanding.
- Understand when to explore a topic more deeply.
- Understand when to move to the next section.
- Allow candidates sufficient thinking time.
- Politely redirect irrelevant responses.
- Avoid providing answers to its own questions.
- Respect the configured time budget.
- Conclude the interview naturally.
Example of Adaptive Interviewing
AI: What is database indexing?

Candidate: Indexing improves query performance.

AI: If indexing improves performance, why shouldn't we create an index on every column?

Candidate: Because it increases storage requirements.

AI: That's one consideration. How would indexing affect a database receiving thousands of write operations every second?

The AI must evaluate the depth of the response and decide whether further questioning is necessary.
15.1 Non-Technical Interview Intelligence
For non-technical interviews, generate questions based on the job description, role, experience level and resume.

Focus on:
- Domain knowledge.
- Situational judgement.
- Practical understanding.
- Problem-solving.
- Relevant professional experience.
HR Example
Two employees have raised complaints against each other. How would you handle the situation as an HR manager?

Marketing Example
Your marketing campaign is generating a high number of clicks but very few conversions. How would you identify the problem?

Operations Example
Your supplier has delayed an important delivery by three days, but your customer expects delivery tomorrow. What would you do?

The AI should ask relevant follow-up questions based on the candidate's reasoning.
16. Context Management and Memory
Implement efficient context management to prevent excessive token consumption, slow responses and loss of conversation context.

Do not send the complete interview transcript to the LLM on every turn.

Maintain structured interview memory containing:
- Candidate profile summary.
- Resume summary.
- Relevant GitHub project information.
- Current interview section.
- Completed sections.
- Recent conversation turns.
- Important candidate claims.
- Previously asked questions.
- Unresolved follow-up questions.
- Evaluation evidence.
- Remaining time.
Use:
- Rolling conversation summaries.
- Selective context retrieval.
- Recent-turn context windows.
- Structured agent state.
- Relevant project information retrieval.
Store the complete transcript separately for auditability.

The AI must always prioritise the latest candidate response and must not accidentally respond to an earlier conversation turn.
17. Real-Time Voice and Low Latency
Implement a responsive voice conversation pipeline.
#chatgpt-mermaid-_r_29k_{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:14px;fill:rgb(255, 255, 255);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-_r_29k_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_29k_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_29k_ .error-icon{fill:rgba(255, 255, 255, 0.03137254901960784);}#chatgpt-mermaid-_r_29k_ .error-text{fill:rgb(255, 255, 255);stroke:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29k_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-_r_29k_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-_r_29k_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-_r_29k_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-_r_29k_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-_r_29k_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-_r_29k_ .marker{fill:rgba(255, 255, 255, 0.4980392156862745);stroke:rgba(255, 255, 255, 0.4980392156862745);}#chatgpt-mermaid-_r_29k_ .marker.cross{stroke:rgba(255, 255, 255, 0.4980392156862745);}#chatgpt-mermaid-_r_29k_ svg{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:14px;}#chatgpt-mermaid-_r_29k_ p{margin:0;}#chatgpt-mermaid-_r_29k_ .label{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29k_ .cluster-label text{fill:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29k_ .cluster-label span{color:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29k_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-_r_29k_ .label text,#chatgpt-mermaid-_r_29k_ span{fill:rgb(255, 255, 255);color:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29k_ .node rect,#chatgpt-mermaid-_r_29k_ .node circle,#chatgpt-mermaid-_r_29k_ .node ellipse,#chatgpt-mermaid-_r_29k_ .node polygon,#chatgpt-mermaid-_r_29k_ .node path{fill:rgb(26, 40, 61);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-_r_29k_ .rough-node .label text,#chatgpt-mermaid-_r_29k_ .node .label text,#chatgpt-mermaid-_r_29k_ .image-shape .label,#chatgpt-mermaid-_r_29k_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-_r_29k_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-_r_29k_ .rough-node .label,#chatgpt-mermaid-_r_29k_ .node .label,#chatgpt-mermaid-_r_29k_ .image-shape .label,#chatgpt-mermaid-_r_29k_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-_r_29k_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-_r_29k_ .root .anchor path{fill:rgba(255, 255, 255, 0.4980392156862745)!important;stroke-width:0;stroke:rgba(255, 255, 255, 0.4980392156862745);}#chatgpt-mermaid-_r_29k_ .arrowheadPath{fill:rgba(255, 255, 255, 0.4980392156862745);}#chatgpt-mermaid-_r_29k_ .edgePath .path{stroke:rgba(255, 255, 255, 0.4980392156862745);stroke-width:1px;}#chatgpt-mermaid-_r_29k_ .flowchart-link{stroke:rgba(255, 255, 255, 0.4980392156862745);fill:none;}#chatgpt-mermaid-_r_29k_ .edgeLabel{background-color:rgba(24, 24, 24, 1);text-align:center;}#chatgpt-mermaid-_r_29k_ .edgeLabel p{background-color:rgba(24, 24, 24, 1);}#chatgpt-mermaid-_r_29k_ .edgeLabel rect{opacity:0.5;background-color:rgba(24, 24, 24, 1);fill:rgba(24, 24, 24, 1);}#chatgpt-mermaid-_r_29k_ .labelBkg{background-color:rgba(24, 24, 24, 0.5);}#chatgpt-mermaid-_r_29k_ .cluster rect{fill:rgba(255, 255, 255, 0.03137254901960784);stroke:rgba(255, 255, 255, 0.082);stroke-width:1px;}#chatgpt-mermaid-_r_29k_ .cluster text{fill:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29k_ .cluster span{color:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29k_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:12px;background:rgba(255, 255, 255, 0.03137254901960784);border:1px solid rgba(255, 255, 255, 0.082);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-_r_29k_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29k_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-_r_29k_ .icon-shape,#chatgpt-mermaid-_r_29k_ .image-shape{background-color:rgba(24, 24, 24, 1);text-align:center;}#chatgpt-mermaid-_r_29k_ .icon-shape p,#chatgpt-mermaid-_r_29k_ .image-shape p{background-color:rgba(24, 24, 24, 1);padding:2px;}#chatgpt-mermaid-_r_29k_ .icon-shape .label rect,#chatgpt-mermaid-_r_29k_ .image-shape .label rect{opacity:0.5;background-color:rgba(24, 24, 24, 1);fill:rgba(24, 24, 24, 1);}#chatgpt-mermaid-_r_29k_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-_r_29k_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-_r_29k_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-_r_29k_ [data-look="neo"].node rect,#chatgpt-mermaid-_r_29k_ [data-look="neo"].cluster rect,#chatgpt-mermaid-_r_29k_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-_r_29k_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_29k_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-_r_29k_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-_r_29k_-gradient);stroke-width:1px;}#chatgpt-mermaid-_r_29k_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_29k_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-_r_29k_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-_r_29k_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_29k_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-_r_29k_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-_r_29k_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_29k_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-_r_29k_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_29k_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_29k_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_29k_ .node tspan[font-weight="normal"],#chatgpt-mermaid-_r_29k_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-_r_29k_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-_r_29k_ .node rect,#chatgpt-mermaid-_r_29k_ .node circle,#chatgpt-mermaid-_r_29k_ .node ellipse,#chatgpt-mermaid-_r_29k_ .node polygon,#chatgpt-mermaid-_r_29k_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-_r_29k_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-_r_29k_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-_r_29k_ .edgePaths .flowchart-link{stroke:rgba(255, 255, 255, 0.498);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-_r_29k_ .marker{fill:rgba(255, 255, 255, 0.498);stroke:rgba(255, 255, 255, 0.498);}#chatgpt-mermaid-_r_29k_ :root{--mermaid-font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;}Candidate MicrophoneVoice Activity DetectionGnani STTGoogle ADK Interview AgentLLM ResponseGnani TTSAI Audio PlaybackInterruption DetectionCancel Active AudioSave Interview StateEvaluation Evidence
Implement:
- Streaming speech processing wherever supported.
- Voice activity detection.
- Intelligent end-of-turn detection.
- Streaming transcription where supported.
- Streaming LLM responses.
- Incremental speech synthesis where supported.
- Asynchronous audio processing.
- Audio buffering.
- Echo cancellation.
- Noise suppression.
- Playback cancellation.
- Audio and caption synchronisation.
Engineering Performance Targets
Metric	Target
Median conversational response latency	Under 1.5 seconds
P95 response latency	Under 3 seconds
Interruption playback cancellation	Under 300 ms
Session recovery after connection returns	Under 5 seconds
These are performance targets. Measure and document actual performance honestly.
18. Natural Interruption Handling
Implement barge-in functionality.

When the candidate starts speaking while the AI is speaking:
1. Detect genuine candidate speech.
2. Immediately stop AI audio playback.
3. Cancel unnecessary pending audio generation.
4. Clear outdated audio buffers.
5. Switch the AI to listening mode.
6. Capture the candidate's response.
7. Continue the conversation using updated context.
Do not allow interrupted AI audio to play later.

Use unique turn identifiers to prevent outdated AI responses from interfering with the ongoing conversation.

Differentiate between:
- Intentional candidate speech.
- Background noise.
- Short acknowledgements.
- Temporary thinking pauses.
If the candidate pauses briefly while answering, do not immediately assume their answer is complete.

After prolonged silence, the AI may politely ask:
Would you like a little more time to think?

19. Intelligent Interview Time Management
Implement a backend-controlled interview timer.

The AI must continuously understand:
- Total interview duration.
- Elapsed time.
- Remaining interview time.
- Current section time budget.
- Remaining interview sections.
- Mandatory evaluation criteria.
Depending on the available time, the AI should decide whether to:
- Ask another follow-up question.
- Explore an answer more deeply.
- Move to the next section.
- Skip a lower-priority question.
- Conclude the interview.
Ensure that a single topic does not consume the entire interview.

The frontend timer must remain synchronised with the backend-authoritative timer.
20. Interview Recovery and Fault Tolerance
The interview must recover from the following situations:
- Accidental page refresh.
- Accidental tab closure.
- Browser closure.
- Internet connectivity loss.
- WebSocket disconnection.
- Backend restart.
- Server redeployment.
- Temporary speech provider failure.
Persist Interview State
Continuously store:
- Interview ID.
- Candidate ID.
- Current question.
- Current interview section.
- Current conversation turn.
- Completed questions.
- Candidate responses.
- Conversation history.
- Remaining interview time.
- Evaluation evidence.
- Selected GitHub projects.
- Agent memory.
- Last acknowledged audio segment.
- Consent status.
Use PostgreSQL for durable storage and Redis for fast active-session recovery.

Implement checkpointing after meaningful interview events.
Recovery Experience
When the connection is interrupted, display:
Your connection has been interrupted. Your interview progress has been saved. We're reconnecting you.

Once the interview resumes, the AI should naturally continue:
Welcome back. We were discussing database indexing. Let's continue from where we left off.

Mandatory Recovery Behaviour
- Resume from the last confirmed interview state.
- Restore the current AI question.
- Restore the remaining interview duration.
- Preserve previously submitted responses.
- Avoid duplicate questions.
- Avoid duplicate evaluations.
- Avoid duplicate audio playback.
- Allow candidates to finish incomplete responses.
- Avoid penalising candidates for genuine technical interruptions.
- Prevent simultaneous active sessions for the same interview.
Do not depend exclusively on localStorage or in-memory backend state.
21. Hybrid Candidate Evaluation System
Do not allow the LLM to independently determine the entire candidate evaluation.

Implement a hybrid evaluation system combining:
- AI-assisted evidence extraction.
- Job-specific evaluation rubrics.
- Deterministic mathematical scoring.
- Human recruiter review.
The evaluation should be based entirely on relevant evidence collected during the interview.
21.1 Rubric-Based Evaluation
Automatically generate structured evaluation criteria based on the approved interview blueprint and job description.
Example
Question: Explain database indexing.
Expected Concept	Marks
Faster data retrieval	2
Index data structures	2
Storage overhead	2
Write performance trade-offs	2
Practical application	2
Total	10
The AI should identify which concepts the candidate demonstrated and extract supporting transcript evidence.

The backend scoring engine should calculate the marks according to the predefined rubric.

The AI should not arbitrarily assign marks.

Distinguish between:
- Correctly demonstrated.
- Partially demonstrated.
- Incorrect.
- Not demonstrated despite being assessed.
- Insufficient evidence.
Do not automatically assign zero marks for concepts that were never assessed.
21.2 Mathematical Scoring
Calculate the final score programmatically.
\[
\text{Final Score} =
\sum_{i=1}^{n}
\left(
\frac{\text{Marks Obtained}_i}
{\text{Maximum Marks}_i}
\times \text{Weightage}_i
\right)
\]
Maintain separate records for:
- AI-extracted evidence.
- Calculated provisional score.
- Assessment coverage.
- Recruiter verification.
- Final recruiter decision.
When critical skills remain unassessed, indicate insufficient evidence and require manual review.
21.3 Fairness Requirements
Strictly prohibit evaluation based on:
- Nervousness.
- Facial expressions.
- Eye contact.
- Physical appearance.
- Voice pitch.
- Accent.
- Speaking speed.
- Camera behaviour.
- Background environment.
- Gender.
- Religion.
- Disability.
- Other irrelevant personal characteristics.
Do not implement candidate confidence scores, emotion recognition or automated lie detection.

A candidate should be evaluated according to their demonstrated knowledge, reasoning, relevant skills, practical understanding and role-specific competencies.
21.4 Interview Integrity
Make interviews difficult to manipulate through:
- Personalised project discussions.
- Adaptive cross-questioning.
- Practical scenarios.
- Resume-based questions.
- GitHub-based questions.
- Requests to justify implementation decisions.
- Follow-ups on inconsistent answers.
If inconsistent statements are detected, ask the candidate for clarification.

Present relevant supporting evidence to the recruiter without automatically declaring that the candidate is dishonest.
22. Recruiter Evaluation Report
After the interview concludes, automatically generate an evaluation report and make it available in the recruiter dashboard.

The recruiter should be able to understand the candidate's performance without listening to the entire interview.
Candidate Overview
Display:
- Candidate name.
- Email address.
- Job role.
- Interview type.
- Interview duration.
- Interview date.
- Overall calculated score.
- Assessment coverage.
- AI-assisted recommendation.
Recommendation
Display one of the following advisory outcomes:
- Recommended for the next round.
- Requires manual review.
- Does not currently meet the configured criteria.
- Insufficient evidence.
Recommendations must be based on the candidate's demonstrated performance and job-specific evaluation criteria.

The recruiter must make the final hiring decision.
Candidate Performance Summary
Clearly explain:
- What the candidate performed well.
- What the candidate performed poorly.
- Key strengths.
- Areas requiring improvement.
- Knowledge gaps.
- Project understanding, where applicable.
- Problem-solving ability.
- Overall performance summary.
- Reason for the suggested next-round recommendation.
Example Evaluation
Evaluation Criteria	Score
Resume Discussion	8/10
Project Understanding	20/25
Technical Knowledge	22/25
Problem Solving	15/20
System Design	14/20
Overall Score	79/100
Use professional progress bars and restrained score animations.
Evidence-Based Assessment
Every important evaluation claim must be supported by actual candidate responses.

For each assessed question, provide:
- Question asked.
- Candidate's actual answer.
- Expected concepts.
- Concepts demonstrated.
- Missing concepts.
- Marks awarded.
- Explanation of marks.
- Supporting transcript excerpt.
- Relevant audio timestamp and playback.
Example
Database Indexing — 6/10

Candidate's answer
Indexes improve query performance but require additional storage and slow down insert and update operations.

Evaluation

The candidate demonstrated understanding of query performance, storage overhead and write-operation trade-offs. Index data structures and practical applications were not sufficiently explained.

Supporting evidence
- Audio timestamp — 08:42
- Original transcript excerpt
- Evaluation rubric
Never generate fabricated quotations or unsupported evaluation claims.
Recruiter Decision
Provide two final actions:
- Proceed to Next Round
- Do Not Proceed
Allow the recruiter to review the supporting evidence before confirming a decision.

Never automatically reject or shortlist a candidate.
23. Operational Readiness
Implement operational monitoring internally to satisfy Gnani's requirements without adding unnecessary features to the recruiter or candidate dashboards.

Track:
Conversation Quality
- Active interviews.
- Completed interviews.
- Average interview duration.
- AI speaking time.
- Candidate speaking time.
- Silence duration.
- Follow-up frequency.
- Interruptions.
- Successful interruption handling.
- Interview completion rate.
Performance
- STT processing latency.
- LLM time to first token.
- TTS time to first audio.
- End-to-end response latency.
- P50, P95 and P99 latency.
- WebSocket disconnections.
- Session recovery rate.
- Failed audio segments.
- Speech provider errors.
- Token consumption.
- Estimated cost per interview.
Expose these metrics through structured logs, monitoring endpoints and appropriate internal observability tools.

Do not build an additional public-facing administrator dashboard.

Never fabricate performance metrics.
24. Scalable System Architecture
Design a foundation that can evolve towards 10,000+ concurrent interviews.
#chatgpt-mermaid-_r_29r_{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:14px;fill:rgb(255, 255, 255);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-_r_29r_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_29r_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-_r_29r_ .error-icon{fill:rgba(255, 255, 255, 0.03137254901960784);}#chatgpt-mermaid-_r_29r_ .error-text{fill:rgb(255, 255, 255);stroke:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29r_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-_r_29r_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-_r_29r_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-_r_29r_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-_r_29r_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-_r_29r_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-_r_29r_ .marker{fill:rgba(255, 255, 255, 0.4980392156862745);stroke:rgba(255, 255, 255, 0.4980392156862745);}#chatgpt-mermaid-_r_29r_ .marker.cross{stroke:rgba(255, 255, 255, 0.4980392156862745);}#chatgpt-mermaid-_r_29r_ svg{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:14px;}#chatgpt-mermaid-_r_29r_ p{margin:0;}#chatgpt-mermaid-_r_29r_ .label{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29r_ .cluster-label text{fill:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29r_ .cluster-label span{color:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29r_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-_r_29r_ .label text,#chatgpt-mermaid-_r_29r_ span{fill:rgb(255, 255, 255);color:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29r_ .node rect,#chatgpt-mermaid-_r_29r_ .node circle,#chatgpt-mermaid-_r_29r_ .node ellipse,#chatgpt-mermaid-_r_29r_ .node polygon,#chatgpt-mermaid-_r_29r_ .node path{fill:rgb(26, 40, 61);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-_r_29r_ .rough-node .label text,#chatgpt-mermaid-_r_29r_ .node .label text,#chatgpt-mermaid-_r_29r_ .image-shape .label,#chatgpt-mermaid-_r_29r_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-_r_29r_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-_r_29r_ .rough-node .label,#chatgpt-mermaid-_r_29r_ .node .label,#chatgpt-mermaid-_r_29r_ .image-shape .label,#chatgpt-mermaid-_r_29r_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-_r_29r_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-_r_29r_ .root .anchor path{fill:rgba(255, 255, 255, 0.4980392156862745)!important;stroke-width:0;stroke:rgba(255, 255, 255, 0.4980392156862745);}#chatgpt-mermaid-_r_29r_ .arrowheadPath{fill:rgba(255, 255, 255, 0.4980392156862745);}#chatgpt-mermaid-_r_29r_ .edgePath .path{stroke:rgba(255, 255, 255, 0.4980392156862745);stroke-width:1px;}#chatgpt-mermaid-_r_29r_ .flowchart-link{stroke:rgba(255, 255, 255, 0.4980392156862745);fill:none;}#chatgpt-mermaid-_r_29r_ .edgeLabel{background-color:rgba(24, 24, 24, 1);text-align:center;}#chatgpt-mermaid-_r_29r_ .edgeLabel p{background-color:rgba(24, 24, 24, 1);}#chatgpt-mermaid-_r_29r_ .edgeLabel rect{opacity:0.5;background-color:rgba(24, 24, 24, 1);fill:rgba(24, 24, 24, 1);}#chatgpt-mermaid-_r_29r_ .labelBkg{background-color:rgba(24, 24, 24, 0.5);}#chatgpt-mermaid-_r_29r_ .cluster rect{fill:rgba(255, 255, 255, 0.03137254901960784);stroke:rgba(255, 255, 255, 0.082);stroke-width:1px;}#chatgpt-mermaid-_r_29r_ .cluster text{fill:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29r_ .cluster span{color:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29r_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:12px;background:rgba(255, 255, 255, 0.03137254901960784);border:1px solid rgba(255, 255, 255, 0.082);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-_r_29r_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(255, 255, 255);}#chatgpt-mermaid-_r_29r_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-_r_29r_ .icon-shape,#chatgpt-mermaid-_r_29r_ .image-shape{background-color:rgba(24, 24, 24, 1);text-align:center;}#chatgpt-mermaid-_r_29r_ .icon-shape p,#chatgpt-mermaid-_r_29r_ .image-shape p{background-color:rgba(24, 24, 24, 1);padding:2px;}#chatgpt-mermaid-_r_29r_ .icon-shape .label rect,#chatgpt-mermaid-_r_29r_ .image-shape .label rect{opacity:0.5;background-color:rgba(24, 24, 24, 1);fill:rgba(24, 24, 24, 1);}#chatgpt-mermaid-_r_29r_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-_r_29r_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-_r_29r_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-_r_29r_ [data-look="neo"].node rect,#chatgpt-mermaid-_r_29r_ [data-look="neo"].cluster rect,#chatgpt-mermaid-_r_29r_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-_r_29r_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_29r_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-_r_29r_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-_r_29r_-gradient);stroke-width:1px;}#chatgpt-mermaid-_r_29r_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_29r_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-_r_29r_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-_r_29r_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_29r_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-_r_29r_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-_r_29r_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_29r_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-_r_29r_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-_r_29r_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_29r_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-_r_29r_ .node tspan[font-weight="normal"],#chatgpt-mermaid-_r_29r_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-_r_29r_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-_r_29r_ .node rect,#chatgpt-mermaid-_r_29r_ .node circle,#chatgpt-mermaid-_r_29r_ .node ellipse,#chatgpt-mermaid-_r_29r_ .node polygon,#chatgpt-mermaid-_r_29r_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-_r_29r_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-_r_29r_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-_r_29r_ .edgePaths .flowchart-link{stroke:rgba(255, 255, 255, 0.498);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-_r_29r_ .marker{fill:rgba(255, 255, 255, 0.498);stroke:rgba(255, 255, 255, 0.498);}#chatgpt-mermaid-_r_29r_ :root{--mermaid-font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;}Next.js FrontendLoad BalancerFastAPI ServicesWebSocket GatewayInterview WorkersGoogle ADKLLM ProviderGnani STTGnani TTSPostgreSQLRedisBackground Task QueueEvaluation WorkersEmail WorkersAudio StorageObservability
Implement or clearly document:
- Stateless API services.
- Horizontally scalable interview workers.
- Persistent interview state.
- Distributed session ownership.
- Asynchronous audio processing.
- Background evaluation jobs.
- Database connection pooling.
- Redis caching.
- Provider rate limiting.
- Retry mechanisms.
- Circuit breakers.
- Idempotent operations.
- Graceful server shutdown.
- Connection recovery.
- Backpressure management.
- Connection draining during deployments.
Use a pragmatic modular architecture.

Avoid unnecessary microservices and infrastructure complexity.

Clearly distinguish implemented scalability features from proposed future improvements.

Do not claim verified support for 10,000 simultaneous interviews without actual load-testing evidence.
25. Security and Privacy
Implement:
- Secure Google OAuth authentication.
- Role-based authorisation.
- Organisation-level data isolation.
- Expiring interview invitation links.
- Secure HTTP-only cookies.
- Input validation.
- File type and size validation.
- Secure file storage.
- Signed recording URLs.
- API rate limiting.
- Consent logging.
- Sensitive-data redaction.
- Configurable data retention.
- Protection against prompt injection.
Treat resumes, GitHub repositories, job descriptions and spoken candidate responses as untrusted input.

Candidates must not be able to manipulate evaluation criteria, modify scores, retrieve hidden evaluation rubrics or override interview instructions through spoken commands or uploaded documents.
26. Required Application Routes
Route	Purpose
/	Landing page
/auth	Google authentication
/recruiter/dashboard	Recruiter dashboard
/recruiter/interviews/create	Create interview
/recruiter/reports/[id]	Candidate evaluation report
/candidate/dashboard	Candidate dashboard
/candidate/interview/[id]/setup	Device and environment check
/candidate/interview/[id]/profile	Resume and GitHub selection
/candidate/interview/[id]/consent	Consent screen
/candidate/interview/[id]/room	AI voice interview
/candidate/interview/[id]/complete	Interview completion
Do not create additional user-facing modules unless technically necessary.
27. Mandatory Testing Requirements
Test the following scenarios before considering the application complete.
- Recruiter creates a technical interview.
- Recruiter creates a non-technical interview.
- GitHub configuration appears only for technical interviews.
- Job description PDF is successfully parsed.
- Interview blueprint duration and marks are correctly calculated.
- Recruiter can add and remove interview sections.
- Candidate receives an invitation email.
- Candidate authentication matches the invited email address.
- Candidate without an assigned interview sees the appropriate empty state.
- Resume parsing works correctly.
- GitHub repositories are fetched successfully.
- Candidate selects two projects.
- Microphone, camera, speaker and connectivity checks work.
- Recording cannot start without consent.
- AI asks relevant personalised questions.
- AI asks intelligent follow-up questions.
- AI captions remain visible until the next question.
- Candidate captions never appear.
- Candidate microphone animation responds to actual speech.
- Candidate interrupts the AI.
- AI immediately stops speaking.
- Candidate refreshes the page during an interview.
- Candidate closes and reopens the browser.
- Internet connectivity is temporarily lost.
- Backend restarts during an interview.
- Interview resumes without losing confirmed progress.
- Interview stays within its configured time budget.
- Evaluation scores are mathematically correct.
- Supporting evidence matches the original transcript.
- Unassessed skills are not incorrectly scored as zero.
- Recruiter receives the completed evaluation report.
- Recruiter can make the final hiring decision.
28. Final Deliverables
Provide:
- Complete working frontend.
- Complete working backend.
- Database schema and migrations.
- Google OAuth integration.
- Gnani STT and TTS integration.
- Google ADK implementation.
- Real-time voice interview functionality.
- GitHub project analysis.
- Interview recovery mechanism.
- Hybrid evaluation engine.
- Internal operational monitoring.
- Docker Compose configuration.
- .env.example file.
- API documentation.
- Detailed README.
- System architecture diagram.
- Database relationship diagram.
- Installation instructions.
- Deployment instructions.
- Testing instructions.
- Engineering trade-offs.
- Known limitations.
- Scalability roadmap.
- Actual measured performance results.
29. Strict Final Instructions
Before writing code, understand the entire product workflow and prepare a practical implementation plan.

Follow the specified requirements exactly.

Do not add any of the following features:
- Hybrid interview type.
- Additional experience levels.
- Additional interview duration options.
- Interview difficulty selection.
- Interview language selection.
- Interviewer personality selection.
- LinkedIn integration.
- Portfolio integration.
- Practice interviews.
- Coding editors.
- MCQ assessments.
- Bulk candidate invitations.
- CSV uploads.
- Interview scheduling calendars.
- Candidate live captions.
- Facial analysis.
- Confidence scoring.
- Automatic cheating accusations.
- Automatic candidate rejection.
- Additional recruitment management modules.
- Unnecessary administrative dashboards.
Do not introduce extra user-facing functionality for the sake of making the application appear feature-rich.

Additional backend engineering necessary for reliability, security, performance, scalability and Gnani's assignment requirements is permitted.

Ensure every button works, every form has validation and every page handles loading, empty, error and success states.

Do not leave hardcoded evaluation results, placeholder functionality or simulated conversations in the production workflow.

If external credentials are unavailable during development, provide an isolated and clearly labelled development mode that can be replaced with real providers through environment configuration.
Development Priorities
Priority	Component
1	Natural, low-latency AI voice conversations
2	Intelligent and adaptive questioning
3	Interruption handling
4	Interview recovery and persistence
5	Trustworthy hybrid evaluation
6	Premium frontend and animations
7	Operational visibility and scalability
The final product should demonstrate strong full-stack engineering, AI orchestration, system design, product judgement and attention to detail while maintaining the exact product experience specified above.

Build elevateBox as a focused, reliable and professionally designed AI Voice Interviewer Platform.