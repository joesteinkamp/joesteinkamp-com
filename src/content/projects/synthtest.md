---
title: SynthTest
year: 2026
role: Open Source
summary: AI-powered synthetic usability testing platform. Define a persona, give it a task and a URL, and a vision LLM navigates a real browser through Figma prototypes and live web apps — no recruit panel needed.
stack: [React, TypeScript, OpenAI, Playwright, Supabase]
repo: https://github.com/joesteinkamp/synthtest
featured: false
accent: p3
order: 14
---

Usability testing without a participant panel. Define a synthetic user — tech literacy, patience level, device preference — give it a task and a URL, and SynthTest launches a headless browser, screenshots the state, asks a vision LLM what to do next, then acts. The whole run streams live and lands as a step-by-step report you can chat with afterward.

Supports both Figma prototypes and live web apps. Routes complex steps to GPT-4o or Gemini and simpler mid-session steps to cheaper models to keep costs down. Multi-tenant via Supabase auth.
