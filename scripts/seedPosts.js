import 'dotenv/config';
import prisma from './lib/prisma.js';
import bcrypt from 'bcryptjs';

// ─── CATEGORIES ──────────────────────────────────────────────────────────────
const categories = [
  { name: 'Technology', slug: 'technology' },
  { name: 'Design',     slug: 'design'     },
  { name: 'Business',   slug: 'business'   },
  { name: 'Lifestyle',  slug: 'lifestyle'  },
  { name: 'Tutorial',   slug: 'tutorial'   },
  { name: 'Opinion',    slug: 'opinion'    },
];

// ─── TAGS ────────────────────────────────────────────────────────────────────
const tags = [
  'AI', 'Web Dev', 'React', 'Node.js', 'CSS', 'UX', 'Productivity',
  'Career', 'Startup', 'Finance', 'Health', 'Mindset', 'Open Source',
  'JavaScript', 'Design Systems', 'Remote Work', 'Marketing',
];

// ─── POSTS ───────────────────────────────────────────────────────────────────
// 3 posts per category = 18 posts total
// Images from Unsplash (reliable CDN links)
const postData = [

  // ── TECHNOLOGY ──
  {
    category: 'Technology',
    title: 'The Rise of AI: How Artificial Intelligence Is Reshaping Every Industry',
    featureImage: 'https://images.unsplash.com/photo-1677442135703-1787eea5ce01?w=1200&q=80',
    tags: ['AI', 'Web Dev'],
    content: `<p>Artificial intelligence is no longer a concept confined to science fiction films or research labs. In 2024, AI has become a fundamental layer of how businesses operate, how software is built, and how people interact with technology on a daily basis. From recommendation engines that serve your next favorite song to large language models that write production code, AI's footprint is enormous and growing rapidly.</p>

<p>The transformation is particularly visible in the software development space. Tools like GitHub Copilot, Cursor, and various AI coding assistants have fundamentally changed how developers write code. Rather than spending hours searching documentation or Stack Overflow, developers can now describe what they want in plain English and receive working implementations within seconds. This doesn't eliminate the need for skilled developers — it amplifies their productivity to unprecedented levels.</p>

<h2>Healthcare's AI Revolution</h2>
<p>In healthcare, AI systems are now capable of detecting cancerous tumors in medical imaging with accuracy that rivals — and sometimes surpasses — experienced radiologists. Companies like DeepMind have developed AlphaFold, which solved a 50-year-old grand challenge in biology by predicting protein structures. This breakthrough is accelerating drug discovery timelines from decades to years.</p>

<p>AI-powered diagnostic tools are being deployed in hospitals worldwide, particularly in regions with limited access to medical specialists. A rural clinic in Southeast Asia can now access diagnostic capabilities that were previously only available at major urban hospitals. This democratization of expertise is one of the most profound impacts of modern AI.</p>

<h2>The Manufacturing Sector</h2>
<p>Smart factories are deploying AI-driven computer vision systems to detect defects on production lines in real time. Predictive maintenance algorithms analyze sensor data from machinery to predict failures before they occur, dramatically reducing costly downtime. These systems process millions of data points per second — a task utterly impossible for human workers.</p>

<p>As AI continues to evolve, the question isn't whether it will transform your industry — it's whether you'll adapt quickly enough to harness its potential or be left behind by competitors who do. The organizations that win in the next decade will be those that treat AI not as a tool but as a strategic partner in every decision they make.</p>`,
  },

  {
    category: 'Technology',
    title: 'Understanding WebAssembly: The Future of High-Performance Web Applications',
    featureImage: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1200&q=80',
    tags: ['Web Dev', 'JavaScript'],
    content: `<p>WebAssembly (often abbreviated as Wasm) is quietly revolutionizing what's possible inside a web browser. For decades, JavaScript was the only language that could run natively in browsers. This created a fundamental ceiling on web application performance — particularly for compute-intensive tasks like video editing, 3D rendering, scientific simulations, and machine learning inference.</p>

<p>WebAssembly changes this entirely. It's a binary instruction format designed as a portable compilation target for programming languages like C, C++, Rust, and Go. Code compiled to WebAssembly runs at near-native speed inside the browser sandbox, unlocking a completely new class of web applications.</p>

<h2>Real-World Applications</h2>
<p>Figma, the wildly popular design tool, runs complex vector rendering and multi-user collaboration entirely in the browser — powered by WebAssembly compiled from C++. Google Earth Web uses Wasm to render detailed 3D terrain and satellite imagery smoothly. AutoCAD brought its full desktop application to the web using WebAssembly, allowing architects and engineers to work without installing any software.</p>

<p>Adobe's creative apps — including Photoshop and Lightroom — now have web versions powered by WebAssembly. This would have been considered science fiction just five years ago. Today it's a reality that designers use daily.</p>

<h2>The JavaScript Ecosystem Is Not Going Anywhere</h2>
<p>It's important to understand that WebAssembly doesn't replace JavaScript — it complements it. JavaScript remains excellent for DOM manipulation, event handling, and general application logic. Wasm handles the heavy computational lifting. The two work together through well-defined interfaces, each playing to its strengths.</p>

<p>For developers, learning to work with WebAssembly opens doors to building tools that were previously impossible on the web. If you've been building standard web apps with JavaScript frameworks, exploring Wasm is one of the highest-leverage investments you can make in your skill set right now.</p>`,
  },

  {
    category: 'Technology',
    title: 'Edge Computing: Why the Future of Infrastructure Lives at the Edge',
    featureImage: 'https://images.unsplash.com/photo-1551808525-51a94da548ce?w=1200&q=80',
    tags: ['Web Dev', 'Open Source'],
    content: `<p>For the past decade, the cloud computing narrative has been one of centralization. Move everything to massive data centers operated by AWS, Google Cloud, or Azure. Centralization brought economies of scale, easy management, and powerful capabilities. But it also brought latency — and for many emerging use cases, latency is unacceptable.</p>

<p>Edge computing turns this model inside out. Instead of sending data from devices to central cloud servers for processing, edge computing pushes computation out to servers located physically close to where data is generated and consumed. Think: server nodes at cell towers, in retail stores, in factory floors, in hospitals.</p>

<h2>Why Latency Matters More Than Ever</h2>
<p>Autonomous vehicles need to make collision-avoidance decisions in milliseconds. A round trip to a cloud server 500 miles away takes 10-50ms — far too slow. Real-time augmented reality applications need to process visual data with imperceptible delay. Industrial robots on a factory floor need immediate responses to sensor inputs to operate safely.</p>

<p>For these applications, data must be processed locally. Edge servers placed close to these devices provide the compute power needed without the round-trip latency of cloud infrastructure. This enables an entirely new generation of applications that are simply impossible with pure cloud architectures.</p>

<h2>CDN-Level Computing at the Edge</h2>
<p>Companies like Cloudflare, Fastly, and Vercel are pioneering "edge functions" — serverless computing that executes at CDN nodes located within milliseconds of virtually every internet user on Earth. Cloudflare Workers, for example, run in over 300 cities worldwide. A user in Yangon, Myanmar gets the same sub-5ms execution time as a user in New York.</p>

<p>The convergence of 5G networks and edge computing infrastructure is about to unlock applications we haven't even imagined yet. Developers who understand this architecture today will be building the transformative applications of the next decade.</p>`,
  },

  // ── DESIGN ──
  {
    category: 'Design',
    title: 'Design Systems at Scale: How to Build UI Components That Last',
    featureImage: 'https://images.unsplash.com/photo-1561070791-2526d30994b5?w=1200&q=80',
    tags: ['Design Systems', 'UX', 'CSS'],
    content: `<p>Every growing product eventually faces the same crisis: designers and developers making slightly different decisions across different parts of the interface. The login button is slightly different from the signup button. The card component on the dashboard looks different from the card on the product page. Colors drift. Spacing becomes inconsistent. What started as a clean interface becomes a patchwork of visual decisions.</p>

<p>A design system is the solution to this entropy. At its core, a design system is a collection of reusable components, guided by clear standards, that can be assembled together to build any number of applications. Companies like Airbnb (DLS), Shopify (Polaris), Google (Material), and IBM (Carbon) have invested heavily in design systems — and the results speak for themselves.</p>

<h2>The Four Pillars of a Good Design System</h2>
<p>The first pillar is a strong foundation: design tokens. These are the primitive values that define your system — colors, typography scales, spacing values, border radii, shadow definitions. Every component in your system should reference tokens, never hard-coded values. This means when you change your primary brand color, it updates everywhere automatically.</p>

<p>The second pillar is a component library — actual, production-ready UI components built with your stack of choice (React, Vue, web components, etc.). These components should be accessible by default, themeable via tokens, and thoroughly documented with usage guidelines and do/don't examples.</p>

<h2>Documentation Is Not Optional</h2>
<p>The third and fourth pillars are documentation and governance. Even the best component library will be misused without clear documentation. Every component needs a documented API, usage guidelines, accessibility notes, and code examples. Tools like Storybook have become the industry standard for living documentation that stays in sync with the actual components.</p>

<p>Governance determines how the design system evolves. Who can contribute? How are breaking changes handled? How do new components get proposed and reviewed? Without clear governance, design systems either stagnate or become chaotic. The most successful design systems treat their work like open source projects — with contribution guidelines, RFCs, versioned releases, and dedicated maintainers.</p>`,
  },

  {
    category: 'Design',
    title: 'The Psychology of Color in UI Design: What Every Designer Must Know',
    featureImage: 'https://images.unsplash.com/photo-1525909002-1b05e0c869d8?w=1200&q=80',
    tags: ['Design Systems', 'UX'],
    content: `<p>Color is the most immediately perceived element of any visual design. Before a user reads a single word, before they notice the layout or typography, they've already formed an emotional impression based on color. This makes color one of the most powerful — and most easily misused — tools in a designer's toolkit.</p>

<p>Understanding color psychology isn't about following rigid rules like "blue means trust" or "red means danger." Those associations are real but deeply context-dependent and culturally variable. In Western cultures, white often symbolizes purity and cleanliness. In many East Asian cultures, white is associated with mourning. A global product needs to consider these nuances carefully.</p>

<h2>Color and User Behavior</h2>
<p>Research consistently shows that color influences user behavior in measurable ways. A famous study found that simply changing a call-to-action button from green to red increased conversions by 21%. But this doesn't mean you should make all your buttons red — it means you should test your specific context with your specific audience, because color effects are highly situational.</p>

<p>Contrast is perhaps more critical than color choice itself. The WCAG 2.1 accessibility guidelines require a minimum contrast ratio of 4.5:1 for normal text and 3:1 for large text. Failing to meet these requirements doesn't just affect users with visual impairments — it degrades readability for everyone, especially in bright sunlight or on low-quality displays.</p>

<h2>Building a Coherent Color System</h2>
<p>The most robust approach to color in UI design is to build a systematic palette rather than choosing individual colors ad hoc. Start with a primary brand color and generate a full scale from 50 (nearly white) to 900 (nearly black) in perceptually uniform steps using a tool like Radix Colors, Tailwind's color generator, or building custom scales in the HSL color space.</p>

<p>Add semantic meaning through naming conventions: use "color-primary" rather than "color-blue," "color-danger" rather than "color-red." This separation of semantic meaning from implementation means you can retheme your entire product — for dark mode, seasonal themes, or white-label versions — by simply remapping the semantic tokens to different values in your scale.</p>`,
  },

  {
    category: 'Design',
    title: 'Micro-Interactions: The Secret Ingredient Behind Delightful User Experiences',
    featureImage: 'https://images.unsplash.com/photo-1586717799252-bd134ad00e26?w=1200&q=80',
    tags: ['UX', 'CSS'],
    content: `<p>What separates a good product from a great one often isn't the big features — it's the small moments. The satisfying click of a like button. The smooth animation when a drawer slides open. The subtle color shift that tells you a form field is focused. These are micro-interactions, and they're the invisible force that makes users describe an app as "polished," "smooth," or "delightful."</p>

<p>Dan Saffer, who popularized the term in his book "Microinteractions," defines them as contained product moments that revolve around a single use case. They have four parts: a trigger that initiates the interaction, rules that determine what happens, feedback that communicates what is happening, and loops and modes that determine how the interaction works over time.</p>

<h2>Why Micro-Interactions Matter</h2>
<p>At a functional level, micro-interactions communicate system status. A loading spinner tells users to wait. A success checkmark confirms an action completed. An error shake on a form field signals invalid input. Without these signals, users are left uncertain about whether their actions had any effect — a major source of frustration.</p>

<p>Beyond function, micro-interactions create emotional connections. When Slack sends you a random encouraging message while loading, when Duolingo's owl celebrates your streak, when your todo app strikes through a task with a satisfying animation — these moments make the product feel alive, human, and worth returning to. They're the digital equivalent of a thoughtful detail in a physical product.</p>

<h2>Implementing Micro-Interactions Without Overwhelming Users</h2>
<p>The golden rule of micro-interactions is that they should enhance the experience without drawing attention to themselves. If a user notices the animation more than the task they were trying to accomplish, the animation has failed. Keep durations short — most micro-interactions should complete in 200-500ms. Ease curves should feel natural, usually ease-out for elements entering the screen and ease-in for elements leaving.</p>

<p>CSS transitions and the Web Animations API give developers powerful tools to implement micro-interactions without heavy JavaScript libraries. For complex, physics-based animations, libraries like Framer Motion (React) and GSAP provide the control needed to create truly sophisticated experiences. Start with the basics — hover states, focus rings, loading indicators — then layer in more complex interactions as you develop intuition for what adds value.</p>`,
  },

  // ── BUSINESS ──
  {
    category: 'Business',
    title: 'From Zero to First Customer: The Lean Startup Methodology in Practice',
    featureImage: 'https://images.unsplash.com/photo-1559136555-9303baea8ebd?w=1200&q=80',
    tags: ['Startup', 'Marketing'],
    content: `<p>Every successful company started with an idea that may or may not have been right. The traditional approach — spend months or years building a complete product, then launch it to the market — is extraordinarily risky. What if customers don't want what you built? What if a key assumption turns out to be wrong? By the time you discover this, you've burned through resources that can't be recovered.</p>

<p>The Lean Startup methodology, popularized by Eric Ries and rooted in practices from Steve Blank's Customer Development process, offers a fundamentally different approach: Build-Measure-Learn. Instead of building a complete product, you build the smallest possible version that allows you to test your most critical assumption. Then you measure the result, learn from the data, and decide whether to persevere or pivot.</p>

<h2>The Minimum Viable Product</h2>
<p>The MVP — Minimum Viable Product — is perhaps the most misunderstood concept in startup culture. It does NOT mean "build a crappy version of your product." It means identifying the minimum set of features that allows you to validate your core hypothesis with real users and real usage data. Sometimes an MVP isn't software at all. Dropbox's MVP was a demo video. Airbnb's MVP was a simple website with photos of the founders' apartment.</p>

<p>The key question when building an MVP is: "What is the riskiest assumption underlying our business model, and how can we test it as quickly and cheaply as possible?" If your riskiest assumption is that people want your product at all, a landing page with a signup form is probably sufficient. If the risk is whether your technical approach works at scale, a more technical prototype is appropriate.</p>

<h2>Metrics That Matter</h2>
<p>Lean startups obsess over "actionable metrics" — data that directly informs decisions — rather than "vanity metrics" like total page views or social media followers. Cohort analysis, retention curves, activation rates, and customer lifetime value tell you whether your product is actually working. A million downloads means nothing if nobody uses the app after day one.</p>

<p>The most important metric for most early-stage companies is retention. If users come back repeatedly, you've found something valuable. If they don't return, no amount of marketing spend will build a sustainable business. Fix retention first, then worry about growth.</p>`,
  },

  {
    category: 'Business',
    title: 'The Art of Fundraising: What Investors Actually Look for in Early-Stage Startups',
    featureImage: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=1200&q=80',
    tags: ['Startup', 'Finance', 'Career'],
    content: `<p>Raising venture capital is simultaneously one of the most discussed and most misunderstood aspects of building a technology startup. Many founders approach fundraising as a validation of their ideas, when it's actually a specific type of financing appropriate for a specific type of business: one with the potential to scale rapidly and generate outsized returns.</p>

<p>Venture capital works because of power law dynamics. A single investment in a company that becomes Airbnb or Stripe can return an entire fund. This means VCs aren't looking for good businesses — they're looking for potential outliers. A business that will reliably generate $10M in annual revenue is a wonderful business but a terrible VC investment.</p>

<h2>What Investors Actually Evaluate</h2>
<p>The team is almost always the primary factor at the pre-seed and seed stage, where the product is unproven and the market is uncertain. Investors are betting that this specific group of people has what it takes to navigate the inevitable chaos of building a company. They look for domain expertise, resilience, coachability, and evidence that the founders understand their customers deeply.</p>

<p>Market size is the second critical factor. Investors use a framework called TAM/SAM/SOM — Total Addressable Market, Serviceable Addressable Market, and Serviceable Obtainable Market. A compelling pitch demonstrates that even capturing a small percentage of the total market produces a very large business. A market that's too small makes the investment unattractive regardless of how well the company executes.</p>

<h2>The Pitch Deck Structure That Works</h2>
<p>After coaching hundreds of startups, most successful investors converge on a similar pitch deck structure: Problem, Solution, Market Size, Product, Business Model, Traction, Team, Competition, Ask. Each slide answers a specific question in the investor's mind. Deviate from this structure only with a compelling reason.</p>

<p>Traction — evidence that real people want and use your product — is increasingly the deciding factor even at early stages. The competitive funding environment means investors can be selective. Founders who arrive with paying customers, strong retention metrics, or impressive usage growth are in a fundamentally different negotiating position than those with only an idea.</p>`,
  },

  {
    category: 'Business',
    title: 'Remote-First Culture: Building High-Performing Teams Across Time Zones',
    featureImage: 'https://images.unsplash.com/photo-1600880292203-757bb62b4baf?w=1200&q=80',
    tags: ['Remote Work', 'Career', 'Productivity'],
    content: `<p>The pandemic forced millions of companies into remote work virtually overnight. Most stumbled through it, replicating office routines on video calls and wondering why everyone was exhausted. A smaller number — the ones who had been doing this intentionally for years — thrived. The difference wasn't technology. It was culture and process.</p>

<p>Remote-first companies like GitLab (1,500+ employees, no offices), Automattic (the company behind WordPress), and Basecamp had built their operating models around asynchronous communication from day one. When the rest of the world went remote, these companies barely noticed. They had solved the hard problems years earlier.</p>

<h2>Async-First Is Not the Same as Never Meeting</h2>
<p>The core principle of remote-first work is that the default communication method should not require real-time presence. Decisions should be made through well-written documents, not synchronous meetings. Context should be recorded, not stored in people's heads. This means investing heavily in written communication — clear Slack messages, thorough Notion documents, detailed GitHub issues.</p>

<p>This doesn't mean eliminating meetings entirely. Synchronous communication has irreplaceable value for relationship building, complex problem-solving that benefits from rapid back-and-forth, and sensitive conversations that require emotional attunement. The key is to be intentional: every meeting should have a clear agenda, a defined outcome, and end with documented decisions and action items.</p>

<h2>The Manager's Role Changes Completely</h2>
<p>Managing remote teams requires a fundamental shift from presence-based management to outcomes-based management. In an office, managers can observe effort — who's at their desk, who seems busy. In a remote setting, this visibility disappears. Effective remote managers define clear goals and success criteria, then trust their teams to find the best path to those outcomes.</p>

<p>Regular one-on-ones become even more critical in remote settings because the informal check-ins that happen naturally in offices — quick conversations at the coffee machine, overhearing someone struggling — don't exist. Intentional connection must replace accidental connection. Companies that invest in this transition build resilient, high-performing teams that consistently outperform their office-bound counterparts.</p>`,
  },

  // ── LIFESTYLE ──
  {
    category: 'Lifestyle',
    title: 'Digital Minimalism: Reclaiming Your Attention in the Age of Infinite Scroll',
    featureImage: 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?w=1200&q=80',
    tags: ['Productivity', 'Mindset', 'Health'],
    content: `<p>The average person now spends over four hours per day on their smartphone. For heavy users, that number climbs to seven or eight hours — more time than most people sleep. We've handed over our attention, the most finite and precious resource we have, to systems deliberately engineered to capture and hold it as long as possible.</p>

<p>Digital minimalism, a term popularized by computer scientist Cal Newport, is not about rejecting technology. It's about being intentional about which technologies you allow into your life, based on whether they serve your deeply held values — not just because they offer some fleeting benefit or because everyone else is using them.</p>

<h2>The Attention Economy's Business Model</h2>
<p>Social media platforms, news apps, and streaming services are all competing for the same thing: your attention. Their revenue depends entirely on how long they can keep your eyes on their screens. This creates a powerful incentive to optimize for engagement at any cost — outrage, anxiety, social comparison, and infinite novelty are all effective at keeping users scrolling.</p>

<p>Understanding this business model changes how you relate to these platforms. You're not the customer — you're the product. The features designed to feel helpful or entertaining are often designed to create compulsive checking behavior. Notifications, streaks, like counts, and infinite scroll are all intentional design choices to maximize time-on-platform.</p>

<h2>A Practical Framework for Digital Minimalism</h2>
<p>Newport suggests a 30-day digital declutter: identify the optional technologies in your life, remove all of them for 30 days, and use that time to rediscover what you actually value and enjoy. At the end of the 30 days, reintroduce technologies only if they serve something you genuinely care about, and only on terms you define.</p>

<p>Concretely, this might mean keeping Instagram but only checking it on desktop, never on your phone. Or keeping YouTube but unsubscribing from every channel and using it as an on-demand tool rather than a passive content stream. The goal is to make technology serve your life rather than the other way around — a distinction that sounds obvious but requires constant, active effort to maintain.</p>`,
  },

  {
    category: 'Lifestyle',
    title: 'The Science of Deep Sleep: Why Quality Rest Is Your Ultimate Productivity Hack',
    featureImage: 'https://images.unsplash.com/photo-1541781774459-bb2af2f05b55?w=1200&q=80',
    tags: ['Health', 'Productivity', 'Mindset'],
    content: `<p>We live in a culture that glorifies hustle and treats sleep as a negotiable luxury. "I'll sleep when I'm dead," goes the saying. The irony is that chronically undersleeping dramatically increases your risk of dying early — from cardiovascular disease, cancer, and diabetes — while simultaneously destroying the cognitive performance you're sacrificing sleep to optimize.</p>

<p>Matthew Walker, director of the Center for Human Sleep Science at UC Berkeley and author of "Why We Sleep," describes sleep deprivation as one of the greatest public health crises of our time. After seventeen hours without sleep, cognitive performance drops to the equivalent of being legally drunk. After twenty-four hours, it drops even further — yet most people function in this impaired state routinely and don't notice because the impairment affects their ability to accurately assess their own impairment.</p>

<h2>What Happens During Deep Sleep</h2>
<p>Sleep is not a single uniform state. It cycles through multiple stages, including light sleep, deep sleep (slow-wave sleep), and REM sleep. Each stage serves different functions. Deep sleep is when the brain's glymphatic system activates — essentially the brain's waste disposal system — flushing out metabolic byproducts including the amyloid plaques associated with Alzheimer's disease.</p>

<p>REM sleep is when memory consolidation occurs. Information processed during the day is transferred from short-term to long-term memory. Creative insights emerge during REM sleep as the brain makes novel connections between disparate pieces of information. Many of the most celebrated scientific and artistic breakthroughs in history happened during or immediately after sleep — from Kekulé's discovery of the benzene ring structure to Paul McCartney's composition of "Yesterday."</p>

<h2>Optimizing Your Sleep Environment</h2>
<p>The most impactful changes for sleep quality are temperature, light, and consistency. Your body temperature needs to drop approximately 1-2 degrees Fahrenheit to initiate sleep. Keeping your bedroom cool (65-68°F / 18-20°C) significantly improves both sleep onset and sleep quality. Blackout curtains or a sleep mask eliminate light that suppresses melatonin. And maintaining a consistent sleep schedule — waking at the same time every day, including weekends — is the single most powerful habit for regulating your circadian rhythm.</p>

<p>Investing in sleep quality is investing in every other area of your life. Athletes perform better. Students learn more. Knowledge workers think more clearly and creatively. Emotional regulation improves. Everything gets better when you sleep well — which makes sleep the highest-leverage habit available to virtually everyone.</p>`,
  },

  {
    category: 'Lifestyle',
    title: 'Building Habits That Stick: The Neuroscience Behind Lasting Behavioral Change',
    featureImage: 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=1200&q=80',
    tags: ['Mindset', 'Health', 'Productivity'],
    content: `<p>Most people who try to build new habits fail — not because they lack willpower or discipline, but because they misunderstand how habits actually form. The popular idea that it takes 21 days to form a habit comes from a misinterpretation of a 1960 book by plastic surgeon Maxwell Maltz. A 2010 study from University College London found that habit formation actually takes anywhere from 18 to 254 days, with an average of 66 days — and significant variation depending on the complexity of the behavior and individual differences.</p>

<p>Understanding the neuroscience of habits — how they form, how they're stored, and how they can be changed — provides a much more reliable foundation for behavioral change than willpower-based approaches.</p>

<h2>The Habit Loop</h2>
<p>MIT researchers studying habit formation identified a three-part neurological pattern: cue, routine, and reward. The cue triggers the brain to initiate a behavior. The routine is the behavior itself. The reward is what tells the brain whether to remember this loop for the future. This framework was popularized by Charles Duhigg in "The Power of Habit" and refined by James Clear in "Atomic Habits."</p>

<p>Over time, the habit loop becomes increasingly automatic. The brain essentially offloads recurring behavioral sequences to the basal ganglia — a deep, ancient brain structure — freeing the prefrontal cortex for more complex decision-making. This is why habits feel effortless once established: they're genuinely handled by a different, more automatic part of the brain.</p>

<h2>Implementation Intentions: The Most Powerful Tool for Habit Formation</h2>
<p>Research by psychologist Peter Gollwitzer found that people who specified when and where they would perform a new behavior were two to three times more likely to follow through compared to those who simply expressed intention. This "if-then" planning — "When I sit down at my desk in the morning, I will immediately open my journal and write for ten minutes" — dramatically increases follow-through by pre-deciding the behavior before willpower-taxing moments arise.</p>

<p>Habit stacking, popularized by James Clear, extends this principle: attach new habits to existing ones. "After I pour my morning coffee, I will meditate for five minutes." The existing habit provides a reliable cue, while the reward of the established habit creates positive associations with the new behavior. Starting small enough that the behavior feels almost too easy is the counterintuitive key to building momentum that eventually makes larger behavioral change possible.</p>`,
  },

  // ── TUTORIAL ──
  {
    category: 'Tutorial',
    title: 'Building a REST API with Node.js, Express, and PostgreSQL — Complete Guide',
    featureImage: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=1200&q=80',
    tags: ['Node.js', 'JavaScript', 'Web Dev'],
    content: `<p>REST APIs are the backbone of modern web applications. Whether you're building a mobile app backend, a microservice, or powering a single-page application, understanding how to design and build robust REST APIs is a fundamental skill for any backend developer. In this tutorial, we'll build a complete, production-ready REST API from scratch.</p>

<p>We'll use Node.js with Express as our server framework, PostgreSQL as our database, and Prisma as our ORM. This stack is used in production by thousands of companies ranging from startups to large enterprises and represents modern best practices for JavaScript backend development.</p>

<h2>Setting Up the Project</h2>
<p>Start by creating a new directory and initializing a Node.js project:</p>
<pre><code>mkdir my-api && cd my-api
npm init -y
npm install express prisma @prisma/client dotenv
npm install -D nodemon</code></pre>

<p>Configure your package.json to use ES modules by adding <code>"type": "module"</code> to your package.json. Create a <code>.env</code> file with your database connection string:</p>
<pre><code>DATABASE_URL="postgresql://user:password@localhost:5432/mydb"
PORT=3000</code></pre>

<h2>Designing Your Database Schema</h2>
<p>Initialize Prisma with <code>npx prisma init</code> and define your schema. A good schema considers relationships, indexes, and constraints upfront — it's far easier to get these right at the start than to migrate them later. Add appropriate <code>@unique</code> constraints, <code>@index</code> decorators for frequently queried fields, and cascade delete rules for related records.</p>

<h2>Implementing CRUD Endpoints</h2>
<p>Structure your API controllers to handle the four fundamental operations: Create (POST), Read (GET), Update (PUT/PATCH), and Delete (DELETE). Each endpoint should validate input, handle errors gracefully, and return appropriate HTTP status codes. A 200 for success, 201 for created, 400 for bad request, 401 for unauthorized, 404 for not found, and 500 for server errors.</p>

<p>Always implement proper error handling with a global error handler middleware. Never let unhandled errors crash your server or expose stack traces to clients. Log errors server-side with context (user ID, request ID, timestamp) to make debugging production issues tractable.</p>`,
  },

  {
    category: 'Tutorial',
    title: 'Mastering React Hooks: From useState to Custom Hooks That Actually Reuse Logic',
    featureImage: 'https://images.unsplash.com/photo-1633356122544-f134324a6cee?w=1200&q=80',
    tags: ['React', 'JavaScript', 'Web Dev'],
    content: `<p>React Hooks transformed how we write React components. Introduced in React 16.8, hooks let you use state, lifecycle effects, context, and other React features in functional components — eliminating the need for class components in virtually all cases. But hooks have a learning curve, and many developers use them without fully understanding how they work.</p>

<p>In this tutorial, we'll go deep on the most important hooks, common patterns, pitfalls to avoid, and how to extract reusable logic into custom hooks that make your codebase dramatically cleaner.</p>

<h2>useState: Not as Simple as It Looks</h2>
<p>useState is the most basic hook, but it has subtle behaviors that trip up many developers. State updates are asynchronous — calling <code>setCount(count + 1)</code> twice in the same event handler won't increment count by 2. Use the functional update form <code>setCount(prev => prev + 1)</code> when the new state depends on the previous state. This is one of the most common bugs in React applications.</p>

<p>When state is an object or array, remember that setState does NOT perform a deep merge like class component's this.setState. You must spread the existing state: <code>setUser(prev => ({ ...prev, name: 'Alice' }))</code>. Forgetting this is another extremely common bug.</p>

<h2>useEffect: The Most Misunderstood Hook</h2>
<p>useEffect runs after every render by default — which is almost never what you want. The dependency array controls when the effect runs. An empty array <code>[]</code> means the effect runs once after the initial render (equivalent to componentDidMount). A dependency array with values means the effect runs when any of those values change. Always include all variables from the component scope that the effect uses in the dependency array — the ESLint plugin <code>eslint-plugin-react-hooks</code> will catch violations.</p>

<h2>Custom Hooks: Where the Real Power Lives</h2>
<p>Custom hooks are ordinary JavaScript functions that call other hooks. The convention is to prefix them with "use." They let you extract stateful logic from components and reuse it across multiple components without changing the component hierarchy.</p>

<p>A <code>useFetch</code> hook that handles loading, error, and data states can replace dozens of duplicated useEffect/useState patterns across your app. A <code>useLocalStorage</code> hook that syncs state to localStorage, a <code>useDebounce</code> hook for search inputs, a <code>useIntersectionObserver</code> hook for infinite scroll — these are the building blocks of a maintainable React codebase.</p>`,
  },

  {
    category: 'Tutorial',
    title: 'CSS Grid vs Flexbox: When to Use Each and How to Combine Them',
    featureImage: 'https://images.unsplash.com/photo-1621839673705-6617adf9e890?w=1200&q=80',
    tags: ['CSS', 'Web Dev'],
    content: `<p>The CSS layout ecosystem was dramatically improved with the introduction of Flexbox and CSS Grid. Before these, developers relied on floats, inline-blocks, and various positioning hacks to achieve layouts that would make any modern developer cringe. Today, the question isn't whether to use modern layout tools — it's knowing which one to use when.</p>

<p>The short answer that most experienced developers agree on: use Flexbox for one-dimensional layouts (rows OR columns), use Grid for two-dimensional layouts (rows AND columns simultaneously). But the nuances matter, and in practice the two technologies complement each other beautifully.</p>

<h2>Flexbox: The Layout Workhorse</h2>
<p>Flexbox excels at distributing space among items in a single direction and aligning them relative to each other. A navigation bar, a card's internal layout, a row of buttons, a centered content block — these are all perfect Flexbox use cases. The key Flexbox properties to master are: <code>flex-direction</code>, <code>justify-content</code>, <code>align-items</code>, <code>flex-wrap</code>, <code>flex-grow</code>, <code>flex-shrink</code>, and <code>flex-basis</code>.</p>

<p>The <code>flex</code> shorthand (<code>flex: 1</code> means <code>flex-grow: 1; flex-shrink: 1; flex-basis: 0%</code>) is one of the most powerful tools in CSS — it creates flexible items that grow and shrink proportionally. Understanding this shorthand deeply will solve a huge percentage of layout challenges.</p>

<h2>CSS Grid: For True Two-Dimensional Control</h2>
<p>Grid is uniquely powerful when you need to control placement in both dimensions simultaneously. Page-level layouts — the classic header/sidebar/main/footer arrangement — are the perfect Grid use case. Card grids where you want items to align both horizontally and vertically. Any layout where content needs to span multiple rows and columns.</p>

<p><code>grid-template-columns: repeat(auto-fill, minmax(300px, 1fr))</code> is perhaps the most powerful single line of CSS ever written — it creates a responsive grid that adds columns when there's space and wraps to fewer columns on smaller screens, with zero media queries required. Understanding the <code>fr</code> unit, <code>auto-fill</code> vs <code>auto-fit</code>, <code>grid-template-areas</code>, and the <code>grid-column/grid-row</code> span properties puts the full power of Grid at your disposal.</p>`,
  },

  // ── OPINION ──
  {
    category: 'Opinion',
    title: 'The Open Source Paradox: How Free Software Powers a Trillion-Dollar Economy',
    featureImage: 'https://images.unsplash.com/photo-1522542550221-31fd19575a2d?w=1200&q=80',
    tags: ['Open Source', 'Career', 'Mindset'],
    content: `<p>The modern technology economy runs on open source software. Linux powers over 90% of the world's servers and virtually all supercomputers. The entire internet infrastructure — web servers, databases, programming languages, networking tools — is built primarily on freely available open source code. Amazon, Google, and Microsoft run trillion-dollar businesses on top of software that was given away for free.</p>

<p>This is one of the most remarkable economic phenomena of the modern era, and it raises profound questions about value, incentive, and sustainability. Why do skilled developers spend thousands of hours building tools they give away? How do the companies that profit most from open source give back? And what happens when the maintainers of critical infrastructure burn out?</p>

<h2>The Log4Shell Lesson</h2>
<p>In December 2021, the world discovered a critical vulnerability in Log4j, a Java logging library maintained by a tiny team of volunteers. Log4j is embedded in hundreds of thousands of products used by virtually every major company on Earth — from Apple and Amazon to countless government systems. The vulnerability allowed attackers to execute arbitrary code on any system running the affected library.</p>

<p>The chaos that followed — frantic security teams racing to patch systems, billions of dollars in emergency response costs — highlighted a structural problem in the technology industry: we've built critical global infrastructure on the shoulders of underfunded volunteers. The Log4j maintainers received almost no financial support from the Fortune 500 companies whose products depended on their work.</p>

<h2>Models for Sustainable Open Source</h2>
<p>The industry is slowly recognizing this problem and experimenting with solutions. GitHub Sponsors and Open Collective allow individuals and companies to directly fund maintainers. Companies like HashiCorp, Elastic, and Redis Labs have explored dual-licensing models that allow free community use while charging enterprises for commercial use. The Open Source Security Foundation (OpenSSF) was established to provide systematic security support to critical open source projects.</p>

<p>None of these solutions is complete. But the fact that we're having this conversation at all represents progress. The open source ecosystem is too valuable — to everyone — to allow it to crumble under the weight of unsustainable economics. Building a more equitable model for compensating the people who maintain our shared digital infrastructure isn't just nice to have. It's a matter of global security.</p>`,
  },

  {
    category: 'Opinion',
    title: 'No-Code and Low-Code Tools Will Not Replace Developers — They Will Change What Developers Do',
    featureImage: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=1200&q=80',
    tags: ['Web Dev', 'Career', 'Mindset'],
    content: `<p>Every few years, a new wave of tools arrives promising to democratize software development — to make it so easy that you don't need "real" programmers anymore. Low-code platforms. Visual builders. AI code generation. "Anyone can build apps now!" go the headlines, followed by anxious Reddit threads from developers wondering if they're about to be automated out of existence.</p>

<p>They won't be. But the nature of their work is changing, and the developers who thrive will be those who understand why — and adapt accordingly.</p>

<h2>What No-Code Tools Actually Do Well</h2>
<p>No-code and low-code tools are genuinely excellent for specific categories of work: internal tools, simple automation, basic CRUD applications, prototyping, and enabling non-technical domain experts to build solutions to their own problems. A marketing team building a custom CRM in Airtable, a finance team automating their reporting in Zapier, a solo founder validating a business idea with Webflow — these are legitimate use cases where no-code tools deliver real value.</p>

<p>The key insight is that this work was never the highest-value work that developers do. Most of the simple CRUD apps that companies need aren't being built by expensive senior engineers — they're not being built at all, or they're being built badly by whoever has the most technical knowledge on the team. No-code tools address this gap. They don't replace specialized engineering.</p>

<h2>What Only Developers Can Do</h2>
<p>Complex system architecture, performance optimization, security implementation, custom algorithm development, real-time systems, and anything at significant scale requires deep technical expertise that no drag-and-drop interface provides. The companies pushing the frontier — building search engines, social networks at scale, real-time financial systems, ML infrastructure — need better engineers, not fewer.</p>

<p>The most valuable skill for developers isn't any specific language or framework — it's the ability to think systematically about complex problems, reason about tradeoffs, and build systems that are reliable at scale. These are deeply human cognitive skills that abstract tools make more leveraged, not obsolete. The developer of the future isn't competing with no-code tools — they're using them as part of their toolkit, focusing their irreplaceable skills on the problems that actually require them.</p>`,
  },

  {
    category: 'Opinion',
    title: 'Why "Move Fast and Break Things" Was Always Bad Advice — Especially Now',
    featureImage: 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=1200&q=80',
    tags: ['Startup', 'Mindset', 'Career'],
    content: `<p>For a decade, "Move Fast and Break Things" was the defining mantra of Silicon Valley. Attributed to Mark Zuckerberg in Facebook's early years, it captured a spirit of urgency, irreverence, and a willingness to prioritize speed over perfection. In the early 2010s, when tech companies were building social networks and photo-sharing apps, the "things" being broken were mostly UX decisions and product direction.</p>

<p>The world has changed. Technology now touches every aspect of society — healthcare, financial systems, democratic processes, physical infrastructure. The "things" being broken are increasingly consequential: privacy, safety, democratic integrity, mental health, and trust in institutions. The mantra that made sense for scrappy startups building consumer apps is dangerously inadequate guidance for the technological systems that now shape human civilization.</p>

<h2>The Costs of Moving Fast</h2>
<p>Facebook's "move fast" culture contributed to an advertising platform so powerful and so poorly governed that it was used to organize ethnic violence in Myanmar, spread COVID misinformation that cost lives, and undermine elections in multiple democracies. Twitter's rapid feature iteration shipped algorithmic amplification systems that rewarded outrage and accelerated polarization before anyone seriously studied the societal effects.</p>

<p>These aren't peripheral harms caused by bad actors. They're predictable consequences of building enormously influential systems without adequate consideration of how they would actually be used. Moving fast precluded the careful thinking that might have identified these risks before deployment at scale.</p>

<h2>What Responsible Speed Looks Like</h2>
<p>The alternative to "move fast and break things" isn't "move slowly and break nothing." It's moving fast on the dimensions where speed is valuable — user research, product iteration, competitive response — while building in the safeguards that prevent catastrophic harms.</p>

<p>This means investing in safety engineering, red-teaming, ethical review processes, and the humility to ask "what could go wrong?" before shipping. It means taking seriously the perspectives of affected communities, not just optimizing for engagement metrics. It means being willing to delay or not ship features when the risk analysis is incomplete. This is harder. It requires more discipline and more investment. But for companies building systems at civilizational scale, it's not optional — it's the minimum standard of responsibility.</p>`,
  },
];

// ─── SEED FUNCTION ────────────────────────────────────────────────────────────
async function main() {
  console.log('🌱 Starting seed...\n');

  // 1. Upsert categories
  console.log('📁 Seeding categories...');
  const catMap = {};
  for (const cat of categories) {
    const c = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name },
      create: cat,
    });
    catMap[cat.name] = c.id;
    console.log(`   ✅ ${cat.name}`);
  }

  // 2. Upsert tags
  console.log('\n🏷️  Seeding tags...');
  const tagMap = {};
  for (const tagName of tags) {
    const slug = tagName.toLowerCase().replace(/[\s.]+/g, '-').replace(/[^a-z0-9-]/g, '');
    const t = await prisma.tag.upsert({
      where: { slug },
      update: { name: tagName },
      create: { name: tagName, slug },
    });
    tagMap[tagName] = t.id;
    console.log(`   ✅ ${tagName}`);
  }

  // 3. Find or create a regular blogger user (NOT admin)
  console.log('\n👤 Setting up regular author...');
  const authorEmail = 'blogger@gmail.com';
  let author = await prisma.user.findUnique({ where: { email: authorEmail } });
  if (!author) {
    const hashed = await bcrypt.hash('blogger123', 10);
    author = await prisma.user.create({
      data: {
        username: 'BlogWriter',
        email: authorEmail,
        password: hashed,
        role: 'USER',
      },
    });
    console.log('   ✅ Regular user created: blogger@gmail.com');
  } else {
    console.log(`   ✅ Using existing author: ${author.username}`);
  }

  // 3b. Delete all existing posts to avoid duplicates
  console.log('\n🗑️  Removing old seeded posts...');
  await prisma.post.deleteMany({});
  console.log('   ✅ Old posts cleared.');

  // 4. Seed posts
  console.log('\n📝 Seeding posts...');
  for (const p of postData) {
    const categoryId = catMap[p.category];
    if (!categoryId) {
      console.log(`   ⚠️  Category not found: ${p.category}`);
      continue;
    }

    // Connect tags
    const tagConnects = (p.tags || [])
      .filter(t => tagMap[t])
      .map(t => ({ id: tagMap[t] }));

    const created = await prisma.post.create({
      data: {
        title: p.title,
        content: p.content,
        featureImage: p.featureImage,
        authorId: author.id,
        categoryId,
        viewsCount: Math.floor(Math.random() * 800) + 50,
        tags: { connect: tagConnects },
      },
    });
    console.log(`   ✅ [${p.category}] ${p.title.slice(0, 60)}...`);
  }

  console.log('\n🎉 Seed complete! 18 posts created across 6 categories.');
}

main()
  .catch(e => { console.error('❌ Seed failed:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
