---
status: approved
---

# Design brief: MICROSCAPE

*Hold the invisible. Talk to science.* A reusable spatial biology lab for Devpost Learn AR with SPECS. Use English throughout development and in all project-authored content, including the interface, voice, code, prompts, tests, and documentation. Preserve original third-party attribution and license files. [PROJECT_CONTEXT.md](../PROJECT_CONTEXT.md) is the master product context.

## The one spatial moment

Looking into a floating animal cell, the learner asks, “What’s that orange thing in the middle?” If the reference is ambiguous, the companion highlights the most plausible mitochondrion and asks “This one?” The learner can clarify and confirm the intended organelle, pinch and pull it into the space beside the cell, and ask about its folds while inspecting it from another angle.

## Why it belongs on glasses

- The cell and its parts occupy stable positions in the room. The learner can walk around them, leave an organelle in mid-air, and find it again from a new viewpoint.
- The companion uses the learner’s view of the virtual specimen, recent actions, and conversation to make “this one” refer to the same object for both of them. Voice lets the learner keep looking at and handling the specimen during the conversation.

## Product or overlay

- **Type.** A virtual product for students, educators, and curious learners with no advanced biology required. The animal cell is the required first vertical slice and minimum demo-ready release. Design the specimen catalog and anatomy bindings from the start so additional specimens can reuse the interaction engine, AI, and interface.
- **What the real version would sense.** Device pose, supported hand inputs, and the learner’s voice during a user-controlled session. Resolve anatomy from the application’s virtual scene and viewer-relative positions. Real-world object recognition and eye tracking are unnecessary.
- **Stand-in for Preview.** Use the simulated room and the single-hand mouse interactor. Test actual speech through the official Gateway first. If necessary, validate a modular voice pipeline and investigate a supported external audio bridge if direct microphone capture is unavailable. Developer-only text input is last-resort test access to the same live AI, scene context, conversation state, and validated actions. Label that path as text testing. It does not satisfy the voice release gate.

## Where things live

- **Gallery and workspace.** Open with a gently curved gallery of recognizable 3D miniatures. Show only genuinely available specimens as selectable. Selecting the animal cell opens a stable workspace in front of the learner. Start the cell about 100 cm away and 20 cm below eye level (both defaults), with its cutaway visible. Let the learner change their viewpoint and reposition the cell.
- **Cell and controls.** Start at a provisional 32 cm display width. The cell floats slightly above a thin holographic manipulation ring attached to its logical root. Two large handles and a front-facing scale arc provide separate targets. Keep them accessible at both ends of the scale range. Place the voice cue by the workspace (default) so the learner can see microphone state while looking at the specimen.
- **Extracted parts.** Follow the learner’s grab and hold the released world pose independently. A useful starting arrangement is about 20–25 cm to either side of the cell’s center and 10–15 cm closer to the learner, at a comfortable height without obscuring the cell. These are Preview tuning targets. Each organelle has its own space, and the learner can turn to see parts that are out of view.
- **Annotations.** Put one primary card alongside its structure, with a delicate spatial connector and enough offset to leave the anatomy clear. Keep its position associated with the organelle while keeping text orientation and size readable through organelle rotation, scaling, and small head movements.
- **Conversation window.** Anchor a compact spatial window beside the specimen. Show the learner's recognized English speech and the companion's spoken English replies as distinct, streaming messages. Keep a short, navigable history available in memory, with subtle Listening, Thinking and Speaking states and the option to collapse or reopen it. Ease the window into its compact state after inactivity. Use original, softly curved glass framing, thin luminous separators, and cyan, teal, violet and soft magenta accents. Keep the window clear of the cell. The anatomical card remains a separate factual reference. Validate the functional panel in Preview and finish its motion and visual polish during the holographic UI phase.
- **Visual identity.** The finished interface must feel like a refined scientific instrument from the future. Use gently curved holographic surfaces, glass-like translucency, refined luminous edges, restrained cyan, teal and cool violet accents, elegant typography, scientific calibration marks, and subtle spatial depth. Use smooth, purposeful motion and consistent feedback across controls. Keep the specimens visually dominant and verify text and cues against the simulated additive display. Basic panels, primitive placeholders, and conventional flat UI are insufficient for the visual acceptance gate.

### Phase 5 visual direction

Develop an original Cyberpunk-inspired holographic scientific instrument. Use the communication interfaces in *Cyberpunk 2077* and *Cyberpunk: Edgerunners* as aesthetic references for density, layering and motion. Create original layouts, assets and artwork. The final pass includes genuinely curved spatial panels, layered holographic surfaces, distinctive typography, refined luminous edges, scientific calibration marks, premium manipulation controls, context-sensitive visibility, an integrated conversation window, coordinated motion and highlights that preserve the original anatomy colors.

Test spatial layout and clutter across the full specimen scale range. The prototype has shown clipped panels and overlap among the specimen, organelle controls, information cards and conversation window. The final layout should keep the target, active controls and essential recovery actions readable and reachable while the cell remains stable in world space.

Readable functional typography takes precedence over decorative visual density. The learner must be able to read essential information at ordinary working distances without zooming in or moving unusually close.

Anatomical information cards use stable, viewport-aware placement that avoids obscuring the specimen, other organelles and important controls. A leader line associates each card with its anatomy. When space is limited, prioritize readable essential controls and the selected structure.

**Offline educational content.** Use one specimen-specific English anatomy reference for the card and companion, adapted from licensed Cell Atelier teaching text with documented supplements. Identify model simplifications accurately, and keep cards available without a voice session or network connection.

**Guided cellular walkthrough.** Explain a reviewed biological pathway or whole specimen in ordered spoken segments. Highlight the relevant represented structures as each segment plays and keep native anatomy, workspace settings and manual selection intact. Treat whole-specimen order as a teaching choice. Give the learner pause, resume, step and stop controls.

**Guided inspection.** On an explicit learner request, the companion may detach an approved assembly, place it clear of anatomy and controls, enlarge it within the supported range, and rotate it slowly. Obtain confirmation for ambiguous targets before motion. Manual grabs and Stop take priority. The part remains where it stopped until restored, and restoration uses the exact native local transform.

World Anchored mode is the default. The optional Workspace Lock softly follows substantial changes in viewing direction while preserving anatomical state, independent manipulation and conversation. Recenter changes the workspace framing and keeps the biological arrangement. Unlocking leaves the workspace at its current world-space pose.

MICROSCAPE must maintain readable functional typography, recognizable interactive controls and coherent spatial composition across supported Preview viewport configurations and representative bright, dark and visually complex environments. Essential information must not depend on dark backgrounds, thin decorative strokes or unusually close viewing distances to remain readable. Viewport changes must not unnecessarily shrink functional text or disrupt biological exploration.

MICROSCAPE must keep grabbing, dragging, extraction, restoration and workspace following responsive during ordinary exploration. Essential controls must stay aligned with their hit targets and settle after meaningful layout changes. Repeated interactions and specimen switches must keep active resources bounded. Verify these requirements in matched Interactive Preview runs and record any remaining device-dependent limits.

## Hands and input

- **Whole cell.** Pinch and drag the ring or its dedicated grip to move the cell. Use the dedicated handles to rotate it. Keep these targets distinct from anatomy and from the scale slider. Lock a grab to the chosen action until release. Use a simplified dedicated grip if needed for compatibility.
- **Holographic Arc Slider.** Pinch and drag the luminous handle on the front arc. Left reduces size and right increases it. Scale uniformly about the cell’s logical center, retain the value on release, and provide a dedicated scale reset to 1.0×. Start with a provisional 0.5×–2.0× range, a 1.0× tick, minus and plus cues, and a compact live readout such as “1.25×”. Use one hand or the Preview mouse throughout.
- **Anatomy.** Aim at an instance, then pinch briefly and release to select it and show its card while leaving it attached. Extraction requires a sustained pinch followed by an intentional pull on an extractable assembly. Use supported InteractionKit grab and drag behavior with a movement threshold tuned in Preview so a held pinch alone or small incidental motion does not detach anything. After release, drag the extracted part to move it and use a contextual rotation grip and scale arc (defaults) for single-hand rotation and resizing in Preview. Several supported parts can remain extracted at once. Offer an opt-in inspection focus that can temporarily bring a part closer and enlarge it without changing its identity or tracking it to the learner’s head.
- **Restore and reset.** Bring a part near its original location for forgiving magnetic restoration. An explicit restore command can also return it. Restore its saved native local transform and logical parent under the cell’s current transform. Moving, rotating, or scaling the cell carries attached anatomy and updates return locations while leaving extracted objects’ world poses and sizes intact. Keep specimen reset available as a separate recovery action.
- **Voice and controls.** Use a learner-controlled conversation mode for consecutive spoken turns, with push-to-talk as a compatibility option. Manual selection and cards provide quick facts. Locate and Restore have direct controls. The companion speaks in casual, scientifically accurate everyday English, usually one or two short sentences and typically 10–35 words. It uses the curated anatomy facts, remembers recent turns, and checks application results before reporting actions. Keep targets large and show a clear aiming state.

## When things show

- **Manipulation ring and scale.** Keep the ring faint at idle. Brighten its edges and reveal the relevant handles and minimal direction cues on approach or hover. During a grab, show only the feedback for the active action, then ease back to idle on release.
- **Extraction and return.** Use restrained separation and magnetic snap feedback. A thin inspection ring, a faint return silhouette, and a short-lived dashed link can clarify the relationship when useful. The return indicator follows the current cell transform.
- **Information card.** Show it after deliberate selection, an explicit information request, or a resolved AI reference as the explanation begins. After extraction release, wait about 300–500 ms. Hover produces highlight feedback alone. During “This one?” show the candidate highlight and wait for confirmation before revealing its card. Show the name, a small functional label, and one concise sentence. Dim or hide the card during a drag, then restore it if the same context remains. Let it fade after about 10 seconds of relevant inactivity, pausing the timer during card use or discussion of the organelle. Looking away briefly leaves it available. Pin overrides inactivity. Dismiss, a new selection, restoration, or specimen switching clears the card. Tune timings in Preview.
- **Companion.** A small ring or waveform shows idle, listening, processing, speaking, and unavailable states. Clearly indicate microphone activity, avoid overlapping voices, and keep the learner’s attention on the specimen. Details belong in conversation. The card remains a quick visual reference.
- **Spatial Locator.** Start only on request from the ring’s Locate control, a spoken request, or a minimal list when several parts are out. Track one stable instance at a time. If the part is off-screen, a small labeled chevron follows its current viewer-relative direction, including up, down, or behind. When it comes into view, fade the chevron and briefly show an outline, brackets, or inspection ring pulse for about 1–2 seconds. This leaves the part’s position, rotation, scale, and selection unchanged. Allow explicit cancellation and clear guidance if the target is restored, removed, or invalidated. Use current scene data and confirm ambiguous voice requests.

## Done criteria

Each one can be checked in Lens Studio's preview. All five are required before the first version is demo-ready.

1. **Premium futuristic spatial experience.** Launch, see a curved holographic gallery with recognizable 3D miniatures, select the animal cell, and walk around its stable world placement. Review actual Interactive Preview screenshots and interact with the menus, ring, cards, and voice cues. Verify that the finished design meets the visual identity above, stays readable in the simulated additive view, and keeps the anatomy foremost.
2. **Complete interactive biological exploration.** Move and rotate the cell with the ring, and resize with the one-handed arc. Pinch briefly and release to see an instance’s highlight and card while it stays attached. Verify that holding the pinch without a deliberate pull, including minor motion, leaves it attached. Sustain a pinch and deliberately pull out one mitochondrion, independently move, rotate, and scale it, release it, then turn until it is out of view. Locate it at its unchanged pose. Transform the parent cell while the part is out and restore the part to the correct anatomical pose. Check that each grab changes only its intended target.
3. **Genuine natural voice conversation.** Ask an unprepared spoken question in English, hear a genuine natural spoken answer from the selected AI, and ask a follow-up without repeating the structure’s name. Continue across several turns and ask for more detail. Verify the conversation window updates both sides, keeps recent messages readable, and collapses without covering the specimen or losing recent history. Developer-only text can verify reasoning and scene actions separately. Genuine microphone input and spoken output are required to pass this gate.
4. **Spatially aware AI with real scene actions.** Choose a view and spoken reference with several plausible matches, such as “that orange thing,” and verify that the app highlights the most plausible individual candidate and asks for confirmation. To test correction, use an ambiguous reference where the first plausible candidate differs from the reviewer’s intended target. Give a relative correction such as “the one below it.” See the highlight switch to the newly resolved instance using the latest scene state and the previous reference, then confirm it and ask about its folds. Change viewpoint and verify that relative references use the new view. Ask the companion to show the nucleus, highlight the other mitochondrion, locate an extracted instance, and restore it. Verify that it reports action success only after the app confirms execution. The example is a test scenario. All candidates, replies, and actions must come from the current scene, conversation, and live AI, without a scripted wrong choice or prewritten response.
5. **Cohesive and reliable session.** Run the sequence from gallery through manipulation, conversation, extraction, inspection, Locate, and restoration without a restart or known blocking runtime errors. Interrupt service deliberately and verify that manual exploration continues, spatial state is preserved, and failures give clear recovery feedback. Use actual Interactive Preview interaction and MCP, with LEAF where applicable, plus manual visual and voice verification.

## Out of scope

- Expand the collection with prepared Cell Atelier specimens, starting with the plant cell once the animal cell meets all five gates. Preserve the reliability of the animal-cell experience as the catalog grows. Optional two-handed resizing is future work. The one-handed arc completes resizing for SPECS and Preview.
- Persistent accounts or cross-session memory, multiplayer, real-world recognition, a permanent keyboard or chatbot, and independently highlighting cristae geometry from the current asset are outside this release. The cutaway, scale, and colors are illustrative teaching choices.

## Risks and open questions

- **Voice feasibility is a release risk.** Run a small end-to-end test early, before completing the interaction system or visual interface. Start with the official Gemini Live integration through Snap Remote Service Gateway. In Interactive Preview, test genuine microphone input, genuine spoken output, conversational continuity, and at least one validated instance-specific scene action, such as a highlight. Evaluate the modular path with Groq Whisper, Gemini Flash, and ElevenLabs synthesis only when observed integration results justify it. Groq GPT-OSS is a backup for text reasoning and ElevenLabs Scribe is a streaming transcription alternative. Choose a voice path using measured latency, speech quality, terminology, continuity, and tool execution. Verify model identifiers, account access, and compatibility before selection. Use all three providers together only when each serves a distinct need.
- **The application owns the scene.** Keep bounded session state across providers, including selection, recent references, extracted parts, and pending or rejected candidates. Rank stable instance IDs using the current scene, the learner’s reference, and relevant conversation history. Ask for confirmation only when there is genuine ambiguity, highlighting the most plausible candidate. For a correction, re-evaluate the latest scene using the previous conversational reference and resolve a different candidate. Validate state, target, permissions, and intent before actions. Guard against stale actions after interruption. Use the supported Gateway credential mechanism or a secure backend. Never expose, log, or commit private credentials. Keep them out of the Lens runtime and distributed Lens.
- **Asset evidence is limited to Blender and GLB.** Reuse the prepared 79,942-triangle hero and 27,150-triangle gallery asset and preserve the Cell Atelier MIT attribution. The manifest defines 15 meshes, 14 selectable instances, nine extractable assemblies, and four independently identifiable mitochondria. Preserve nucleus/nucleolus and ER/attached ribosome relationships. Verify importer scale, materials, bindings, picking, and performance in Lens Studio. Capture native local restore poses after import. See the [asset report](../source-assets/ASSET_PREPARATION_REPORT.md), [validation](../source-assets/validation.json), and [semantic metadata](../source-assets/metadata/).
- **Preview evidence has limits.** Use the current Lens Studio 5.25.0 and InteractionKit 4.0.0 setup, with SPECS 27 Interactive Preview. LEAF still needs a compatible project package and Preview execution configured after approval. Validate simulated one-hand behavior, card legibility, edge guidance, and separation of adjacent controls. Label physical hand tracking, optical comfort, and device performance as untested.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
