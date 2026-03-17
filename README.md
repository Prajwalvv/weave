# Rylvo: Personalized AI Course Generator

Rylvo is a **course-centric learning system** designed to generate personalized, video-based courses tailored to a learner's specific needs and expertise level.

Unlike generic course platforms, Rylvo builds a bespoke curriculum for every user. It starts by generating a comprehensive "Big Book of Content"—a master script for the entire course—and then transforms that script chapter-by-chapter into engaging video lessons.

## 🚀 Core Philosophy

### 1. Script-First Approach ("The Big Book of Content")
Before a single pixel of video is generated, Rylvo creates a complete, coherent textual foundation for the course. This ensures that:
- The narrative arc is consistent.
- Concepts build upon each other logically.
- The depth of content matches the user's requested expertise level.

### 2. Deep Personalization
Rylvo adapts the curriculum based on:
- **Topic**: (e.g., "How LLMs work", "Advanced React Patterns", "History of Rome")
- **Expertise Level**: Beginner, Intermediate, or Expert.
- **Learning Goals**: specific outcomes the user wants to achieve.

### 3. Chapter-Wise Video Generation
Once the script is locked, the engine generates video content for each chapter, sticking to a consistent visual and pedagogical theme throughout the entire course.

## 🛠️ System Workflow

1.  **User Onboarding**: User selects a topic and defines their current knowledge level.
2.  **Curriculum Design**: The system generates a detailed Table of Contents.
3.  **Script Generation**: A detailed script is generated for every chapter (The "Big Book").
4.  **Production**:
    -   Voice synthesis (TTS).
    -   Visual asset generation (Slides, Diagrams, Code Snippets).
    -   Video assembly.
5.  **Learning**: User consumes the course in a distraction-free, single-theme interface.

## 📦 Getting Started

### Prerequisites
- Node.js & npm/yarn/pnpm

### Installation

```bash
npm install
# or
yarn install
```

### Running the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the application.

## 🏗️ Architecture

-   **Frontend**: Next.js (App Router), TailwindCSS
-   **AI Engine**: LLM for Script Generation & Content Orchestration
-   **Video Engine**: Component-based video rendering (Remotion or similar approach)

## 📝 Roadmap

- [ ] **Script Engine**: Implementation of the "Big Book of Content" generator.
- [ ] **Personalization Layer**: logic to adjust complexity based on user inputs.
- [ ] **Video Renderer**: Pipeline to convert text scripts into visual video segments.
- [ ] **Course Player**: A dedicated UI for consuming the generated chapters.
