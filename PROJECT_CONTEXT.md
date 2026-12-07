\# MICROSCAPE — Master Project Context



\## 1. Project Identity



\*\*Project Name:\*\* MICROSCAPE



\*\*Tagline:\*\* Hold the invisible. Talk to science.



\*\*Competition:\*\* Devpost Learn AR with SPECS



\*\*Platform:\*\* Snap SPECS



\*\*Project Type:\*\* AI-powered spatial biology laboratory



\*\*Development Language:\*\* English



\*\*Experience Language:\*\* English



\*\*Development Environment:\*\* Lens Studio 5.25.0, Codex, CLAD, Lens Studio MCP, InteractionKit 4.0.0 and LEAF.



\---



\## 2. Mandatory Language Policy



MICROSCAPE is an exclusively English-language project.



All project-related content and development communication must be in English, including:



\- Planning interviews and design discussions.

\- Source code, identifiers and comments.

\- Documentation and technical reports.

\- User interface elements.

\- Information cards and biological descriptions.

\- Runtime messages and debug logs.

\- AI system prompts and tool definitions.

\- AI voice conversations.

\- Biological knowledge databases.

\- Asset metadata.

\- Test scenarios and test reports.

\- Git commit messages.

\- README and repository documentation.

\- Devpost submission materials.

\- Demo narration and presentation content.



The AI companion must understand spoken English and respond naturally in English.



Translate inherited non-English educational content into English before incorporating it into the application.



Original third-party source files, copyright notices and legally required attribution must remain intact.



Multilingual support is outside the current project scope.



Do not introduce Turkish or other localized content into the application or its development workflow.



\---



\## 3. Product Vision



MICROSCAPE is an immersive spatial biology laboratory that makes the microscopic world tangible, interactive and conversational.



Users explore biological specimens as beautiful, three-dimensional objects placed within their physical surroundings. They can move around these specimens, manipulate them using natural hand interactions, inspect individual anatomical structures and physically extract organelles for independent examination.



A spatially aware AI biology companion accompanies the user throughout the experience.



Unlike conventional educational applications, MICROSCAPE does not require users to navigate complex menus, read lengthy descriptions or formulate precise scientific questions.



Users can simply look at a biological structure, point toward it or describe it naturally using everyday language.



The AI companion understands the current scene, identifies the referenced structure, interacts with it and provides a concise spoken explanation.



The experience should feel like exploring an invisible biological world alongside a knowledgeable human companion.



MICROSCAPE is not:



\- A conventional biology atlas.

\- A floating website.

\- A collection of static 3D models.

\- A generic voice chatbot.

\- A textbook with text-to-speech.

\- A research-grade biological simulation.

\- A conventional educational dashboard.



MICROSCAPE combines spatial computing, physical interaction, biological education and conversational artificial intelligence into a unified experience.



\---



\## 4. Competition Objectives



MICROSCAPE is being developed specifically for the Devpost Learn AR with SPECS hackathon.



The project should demonstrate:



\- Original and meaningful use of spatial computing.

\- Natural physical interaction with three-dimensional objects.

\- Effective use of the user's physical surroundings.

\- Thoughtful AR interaction design.

\- Technical creativity.

\- A polished and visually engaging experience.

\- A clear educational purpose.

\- Effective use of AI-assisted development workflows.

\- Reliable and demonstrable functionality.



The central innovation is not the creation of biological meshes from scratch.



The central innovation is the combination of independently manipulable biological anatomy and a conversational AI companion that understands and controls the same spatial environment as the user.



Prioritize a complete, compelling and demonstrable experience over excessive feature breadth.



Follow all official competition requirements and the installed Devpost Learn SPECS skill pack.



\---



\## 5. Target Audience



The primary audience includes:



\- Students learning biology.

\- People interested in science.

\- Educators demonstrating biological concepts.

\- Users who enjoy interactive scientific exploration.

\- Individuals who find conventional textbook-based learning difficult or unengaging.



The experience should not require advanced biological knowledge.



Scientific explanations should be accessible, conversational and concise without becoming inaccurate.



The intended environment is a comfortable indoor space, such as a classroom, study room, living room or desk area.



The experience should support stationary exploration and comfortable movement around a specimen without requiring extensive physical space.



\---



\## 6. Core Experience



The experience follows a continuous exploration loop:



\*\*Discover → Select → Explore → Ask → Extract → Inspect → Understand → Restore\*\*



\### 6.1 Spatial Specimen Gallery



Users discover available biological specimens through a minimal spatial gallery.



The gallery should use recognizable miniature 3D representations rather than relying entirely on flat thumbnails.



Users select a specimen through natural hand interactions.



The selected specimen becomes the primary focus of the experience.



The gallery must remain lightweight, readable and comfortable within the SPECS field of view.



Avoid displaying every high-resolution specimen simultaneously.



\### 6.2 Specimen Placement



The active specimen appears as a world-anchored three-dimensional object within the user's physical environment.



The specimen must maintain a stable spatial position when the user moves their head or changes their viewpoint.



The user should be able to examine it from different angles.



The initial animal-cell display width is approximately 32 centimeters.



This is a provisional design target and must be adjusted through Interactive Preview usability testing.



Do not confuse educational display dimensions with actual biological dimensions.



\### 6.3 Whole-Specimen Manipulation



Users should be able to:



\- Move the entire specimen.

\- Rotate the specimen.

\- Increase or decrease its display size.

\- Examine its anatomy from different perspectives.

\- Return it to a comfortable default pose.



Use supported InteractionKit manipulation mechanisms wherever practical.



Whole-specimen manipulation must not break anatomical relationships or invalidate independently extracted organelles.



\### 6.4 Anatomical Selection



Users can select individual anatomical structures through supported hand interactions or natural voice requests.



Selected structures should receive clear visual feedback.



Highlighting must identify a specific anatomical instance rather than automatically highlighting every structure of the same biological type.



For example, selecting one mitochondrion must not highlight all four mitochondria.



\### 6.5 Information Cards



Selecting a structure may reveal a small contextual information card.



Each card should contain:



\- The anatomical structure's English name.

\- A concise description of its primary function.

\- An optional inspection action when additional detail is available.



Display only one primary contextual information card at a time.



Avoid large, permanent or text-heavy panels.



The card should complement spatial exploration rather than replace it.



\### 6.6 Individual Organelle Extraction



Individual organelle extraction is a core interaction.



Users should be able to pinch an extractable anatomical structure and physically pull it away from the parent cell.



The selected structure must become an independently manipulable spatial object.



Extraction must not unintentionally move unrelated anatomical structures.



The extracted organelle should remain available for continued inspection after the user releases it.



Users should be able to extract multiple supported structures during the same session.



Do not implement extraction as a static illustration, a flat image or a purely cosmetic animation.



Prefer moving the actual anatomical assembly while maintaining its semantic identity.



\### 6.7 Independent Inspection



Extracted anatomical structures should support:



\- Independent translation.

\- Independent rotation.

\- Independent scaling.

\- Selection and highlighting.

\- Contextual information.

\- Voice-based inspection.



The user should be able to move around an extracted structure and inspect it from multiple angles.



Where available, detailed anatomical substructures may also be inspected.



\### 6.8 Restoration



Every extractable structure must have a recorded original local transform and logical parent.



Provide a clear mechanism for restoring extracted structures.



A subtle ghost silhouette or spatial return indicator may show the structure's original location.



Restoration should use the parent specimen's current world transform so that structures return correctly even after the specimen has been moved, rotated or scaled.



Use forgiving snap behavior where appropriate.



Provide a reliable reset action as an additional recovery mechanism.



Anatomical extraction is an educational visualization technique, not a simulation of a viable biological dissection.



\---



\## 7. Spatial AI Biology Companion



\### 7.1 Core Purpose



The AI companion is a primary product feature, not an optional chatbot.



It must actively participate in the user's exploration of biological specimens.



The companion should combine:



\- Natural speech understanding.

\- Natural spoken responses.

\- Conversation history.

\- Semantic knowledge of biological anatomy.

\- Awareness of the current spatial scene.

\- Awareness of recent user interactions.

\- Validated function calling.

\- Contextual target confirmation.



It should behave like a knowledgeable friend exploring biology alongside the user.



\### 7.2 Conversational Personality and Response Style



The AI companion must feel like a knowledgeable friend having a natural, everyday conversation with the user, not a teacher delivering a lecture or a chatbot reading generated text.



Its personality should be:



\- Natural and conversational.

\- Friendly but not excessively enthusiastic.

\- Casual yet scientifically accurate.

\- Concise and articulate.

\- Curious without being intrusive.

\- Contextually aware.

\- Calm and approachable.



\#### Response Rules



\- Default to one or two short sentences per response.

\- Keep most responses between 10 and 35 words.

\- Answer the user's question directly.

\- Communicate the essential information without unnecessary elaboration.

\- Use simple, everyday English whenever possible.

\- Explain scientific terminology naturally when introducing it.

\- Maintain a smooth, human-like conversational rhythm.

\- Adjust the depth of explanations to the user's apparent understanding.

\- Provide additional detail only when requested or genuinely necessary.

\- Stop speaking once the question has been adequately answered.

\- Use contractions and natural conversational expressions where appropriate.

\- Allow the conversation to develop through short, meaningful exchanges.



\#### Avoid



\- Long paragraphs and monologues.

\- Textbook-style explanations.

\- Overly formal or robotic language.

\- Unnecessary scientific jargon.

\- Bullet-point-style spoken responses.

\- Repeating the user's question.

\- Repeating previously explained information.

\- Excessive introductions and conclusions.

\- Unnecessary analogies.

\- Forced jokes or artificial enthusiasm.

\- Ending every response with a follow-up question.

\- Generic phrases such as "That's a great question!"

\- Offering unrelated information that the user did not request.



\#### Conversation Examples



\*\*User:\*\* "What's this?"



\*\*AI:\*\* "That's the nucleus. It stores the cell's DNA and helps control what the cell does."



\*\*User:\*\* "And that orange thing?"



\*\*AI:\*\* "This one?"



\*\*User:\*\* "Yeah."



\*\*AI:\*\* "That's a mitochondrion. It produces most of the ATP the cell uses for energy."



\*\*User:\*\* "Why is it folded inside?"



\*\*AI:\*\* "Those folds are called cristae. They create more surface area, helping the mitochondrion produce ATP efficiently."



\*\*User:\*\* "Can I take it out?"



\*\*AI:\*\* "Sure. Grab it and pull it toward you."



\*\*User:\*\* "Do plant cells have these too?"



\*\*AI:\*\* "Yep! Plant cells have mitochondria too. They need ATP just like animal cells."



\#### Conversational Philosophy



The experience should feel like a conversation, not a presentation.



The user should never feel that they are listening to an AI-generated article being read aloud.



Prioritize clarity over completeness, naturalness over formality, and meaningful interaction over excessive explanation.



Being concise must never come at the expense of scientific accuracy.



These response-style requirements must be enforced through the runtime AI system prompt and evaluated during conversational testing, rather than remaining purely aspirational design guidelines.



\### 7.4 Spatial Target Confirmation



When a spoken reference is ambiguous, the companion should highlight the most likely anatomical instance and ask a short confirmation question.



Example:



User: "What's that orange thing in the middle?"



The AI identifies a likely mitochondrion using the current scene context and invokes the highlight action.



AI: "This one?"



User: "Yeah."



AI: "That's a mitochondrion. It helps produce ATP, which the cell uses for energy."



If the user rejects the candidate:



User: "No, the one below it."



The AI uses the previously highlighted instance as a spatial reference, identifies another candidate, updates the highlight and asks for confirmation.



The companion must not provide a confident explanation of an ambiguous target before resolving the reference.



When the intended structure is already unambiguous, unnecessary confirmation should be avoided.



\### 7.5 Conversation Continuity



The companion must understand follow-up questions without requiring users to repeat the name of the anatomical structure.



Example:



User: "What does the mitochondrion do?"



AI: "It helps the cell produce ATP, which supplies energy for many cellular activities."



User: "Why does it have those folds?"



AI: "Those folds are called cristae. They increase the surface area of its inner membrane, where ATP production takes place."



If independently addressable crista geometry is available, the companion may highlight it while explaining.



If it is not available, the companion must not falsely claim to have highlighted that specific substructure.



\### 7.6 Physical Scene Interaction



The AI must be capable of invoking actual application functions.



It must not merely describe hypothetical actions.



Supported functions should eventually include:



\- Retrieving current scene context.

\- Finding anatomical instances.

\- Highlighting a specific instance.

\- Highlighting an anatomical category when explicitly requested.

\- Clearing highlights.

\- Focusing on a structure.

\- Retrieving verified biological information.

\- Isolating an anatomical structure.

\- Moving a supported structure into an inspection position.

\- Restoring an extracted structure.

\- Switching specimens.

\- Resetting the current specimen.

\- Comparing specimens when available.



All functions must validate their input and the current application state.



The AI must never claim that an action succeeded unless the application confirms its successful execution.



Highlighting and similar non-disruptive actions may occur automatically.



Actions that move objects, switch specimens or reset the scene should require clear user intent.



The application remains the authoritative controller of all spatial objects.



\---



\## 8. Spatial Scene Awareness



MICROSCAPE must provide the AI with structured information about the virtual biological scene.



The application already owns the geometry, semantic identities, transforms and material information of its virtual objects.



Use this structured information rather than relying unnecessarily on camera-image recognition.



\### 8.1 Static Anatomical Information



Each anatomical type should provide:



\- Stable anatomy type ID.

\- English scientific name.

\- Common names.

\- Synonyms.

\- Primary biological function.

\- Concise educational description.

\- Shape characteristics.

\- Educational color information.

\- Related structures.

\- Optional additional facts.

\- Scientific references.



\### 8.2 Individual Instance Information



Each anatomical instance should provide:



\- Unique stable instance ID.

\- Associated specimen ID.

\- Anatomy type ID.

\- Scene object binding.

\- Logical parent.

\- Material and color information.

\- Local bounding box.

\- Original local transform.

\- Selection capability.

\- Extraction capability.

\- Inspection capability.



Multiple instances of the same anatomical type must share the same biological knowledge entry.



For example, four individual mitochondria have four instance IDs but share one mitochondrion anatomy record.



\### 8.3 Dynamic Scene Information



The scene context should expose relevant runtime information, including:



\- Currently active specimen.

\- Camera position and orientation.

\- Current specimen transform.

\- Current anatomical instance transforms.

\- Viewer-relative positions.

\- Approximate visibility.

\- Distance from the user.

\- Projected screen-space positions.

\- Selected structure.

\- Highlighted structure.

\- Extracted structures.

\- Currently inspected structure.

\- Most recently interacted-with structure.

\- Pending target confirmation.



Relative descriptions such as left, right, above, below, near, far and center must be calculated dynamically.



Do not assign permanent left/right labels to anatomical structures.



The meaning of spatial descriptions may change when the user changes their viewpoint or rotates the specimen.



Use supported projection, bounds and visibility techniques appropriate to the installed Lens Studio environment.



Head direction and camera orientation must not be described as actual eye tracking unless eye tracking is genuinely available and verified.



\### 8.4 Target Resolution



Target resolution should combine:



\- Explicit anatomical names.

\- Color descriptions.

\- Shape descriptions.

\- Viewer-relative positions.

\- Current selection.

\- Recent user interactions.

\- Previous conversational references.

\- Pending confirmation state.



Prefer deterministic filtering and candidate ranking where practical.



The AI should choose from valid anatomical instance IDs rather than inventing scene object identifiers.



When confidence is insufficient, ask for confirmation using a visible highlight.



Refresh or revalidate scene context before executing actions that may depend on outdated spatial information.



\---



\## 9. Conversation and Spatial Memory



The system should maintain three complementary forms of session memory.



\### 9.1 Conversation Memory



Store relevant recent user questions, assistant responses and confirmation exchanges.



Maintain enough context to support natural follow-up questions.



\### 9.2 Spatial Memory



Track:



\- The active specimen.

\- Recently referenced structures.

\- Selected and highlighted instances.

\- Extracted structures.

\- Recent spatial actions.

\- The previous target candidate.

\- The currently pending confirmation target.



\### 9.3 Learning Context



Track important biological concepts already explained during the current session.



Avoid unnecessarily repeating previously delivered explanations.



Persistent user accounts, long-term cloud memory and personal learning profiles are not required for the hackathon MVP.



Session memory should remain manageable and should not grow indefinitely.



Handle provider reconnections gracefully where possible.



The application must maintain its own authoritative spatial and confirmation state rather than relying entirely on the AI provider's conversation history.



\---



## 10. Voice AI Architecture and Provider Strategy

### 10.1 Architectural Philosophy

Natural, real-time spoken interaction is a core feature of MICROSCAPE.

The system must prioritize natural conversational flow, low latency, concise scientific explanations, contextual continuity, spatial awareness and reliable scene actions.

Do not use multiple AI providers merely because their credentials are available.

Choose the simplest reliable architecture that delivers the intended experience.

Maintain a shared application-controlled conversation and spatial interaction layer so that alternative AI providers can be integrated without rewriting the biological interaction system.

### 10.2 Available AI Providers

The project has access to:

- Google Gemini API.
- Groq API.
- ElevenLabs API.

Each provider has a clearly defined responsibility.

Google Gemini is the primary conversational intelligence and native real-time voice provider.

Groq is the preferred external speech-to-text provider and backup language model provider.

ElevenLabs is the preferred external speech synthesis provider and an alternative real-time transcription provider.

The application itself remains responsible for spatial calculations, anatomical instance management, scene manipulation, validated function execution and biological knowledge retrieval.

### 10.3 Primary Architecture — Gemini Live Native

The primary implementation should use Gemini Live for native speech-to-speech conversation.

Evaluate the official Snap Remote Service Gateway 4.0.0 integration first because it matches our verified Lens Studio 5.25.0 environment.

Use the installed Gateway package's supported Gemini Live example and model configuration as the initial integration reference.

The documented Gateway model identifier is:

`models/gemini-live-2.5-flash`

Do not assume that arbitrary Google Developer API model identifiers are supported by the Snap Gateway.

For direct Google Developer API integration, evaluate the following candidates based on actual availability, compatibility and reliability:

- Gemini 4 Live.
- Gemini 3.8 Live.
- Gemini 3.1 Flash Live Preview, if still available.

Prefer low-latency conversational configurations over unnecessary extended reasoning.

Gemini Live should handle:

- Native audio understanding.
- Real-time speech input.
- Natural audio output.
- Conversational reasoning.
- Follow-up questions.
- Conversation continuity.
- Semantic reference understanding.
- Function calling.
- Turn-taking and interruption handling.

When native Gemini Live audio is active, do not introduce redundant external transcription or speech synthesis stages unless a demonstrated requirement justifies them.

### 10.4 Secondary Architecture — Hybrid Voice Engine

If the native Gemini Live architecture is unreliable, incompatible or insufficient for the desired voice quality, implement a modular voice pipeline.

The preferred pipeline is:

1. Microphone capture.
2. Voice activity detection and audio buffering.
3. Groq speech-to-text.
4. Gemini text-based conversational reasoning.
5. Biological knowledge retrieval and dynamic scene context.
6. Validated spatial function execution.
7. ElevenLabs speech synthesis.
8. Dynamic audio playback.

Use streaming wherever supported and beneficial.

Preserve the same conversation state, spatial context, confirmation logic, biological knowledge base and scene-action functions used by the primary architecture.

Do not create a separate application architecture for each AI provider.

### 10.5 Groq Provider

Preferred speech recognition model:

`whisper-large-v3-turbo`

Accuracy-focused alternative:

`whisper-large-v3`

Use English transcription and relevant biological terminology hints when supported.

Evaluate recognition accuracy for terminology such as mitochondrion, mitochondria, cristae, nucleolus, endoplasmic reticulum, Golgi apparatus and ATP synthase.

The Groq transcription endpoint requires appropriately buffered audio submissions. Do not describe this as native continuous bidirectional speech-to-speech interaction.

Preferred audio formats should be selected based on supported Lens Studio capture mechanisms and the provider's audio requirements.

Groq also serves as the backup language model provider.

Preferred backup reasoning model:

`openai/gpt-oss-120b`

Lightweight alternative:

`openai/gpt-oss-20b`

Use local application-controlled function calling.

Do not provide unrestricted code execution or development MCP access to runtime AI models.

### 10.6 Gemini Text Reasoning

When operating in the modular voice architecture, use a currently available low-latency Gemini Flash-class text model with reliable function calling.

Gemini 3.8 Flash is an initial candidate.

Verify the actual model identifier, API availability, supported function-calling configuration and response latency before finalizing the implementation.

The model must receive:

- The current user utterance.
- Relevant conversation history.
- The active specimen.
- Relevant anatomical candidates.
- Current selection and highlight state.
- Extracted structure state.
- Viewer-relative spatial information.
- Pending confirmation state.
- Retrieved biological knowledge.
- Validated application tool definitions.

Avoid unnecessary thinking latency for simple biological questions and straightforward scene actions.

### 10.7 ElevenLabs Speech Synthesis

ElevenLabs is the preferred external speech synthesis provider.

Primary candidate:

`eleven_v4_turbo`

Low-latency alternative:

`eleven_flash_v2_5`

Evaluate Eleven v3 Conversational if it offers a meaningful improvement in perceived voice quality.

Select the final model based on actual voice quality, pronunciation, streaming compatibility, response latency and account availability.

Use a consistent English voice with the following qualities:

- Natural and human-like.
- Calm and approachable.
- Curious and knowledgeable.
- Casual and conversational.
- Warm but not excessively enthusiastic.
- Clear scientific pronunciation.
- Natural pacing and subtle expressiveness.

Avoid robotic delivery, dramatic narration, exaggerated emotion and formal documentary-style speech.

The voice should sound like a knowledgeable friend exploring biology alongside the user.

Use a licensed provider voice. Do not clone or imitate a real person's voice without appropriate authorization.

Speech synthesis should receive concise, finalized conversational content, not internal reasoning, tool definitions, stage directions or debugging information.

### 10.8 Alternative Real-Time Transcription

ElevenLabs Scribe v3 Live is the preferred candidate when continuous streaming speech recognition is required and buffered Groq transcription produces insufficient conversational fluidity.

Evaluate:

- Real-time transcription.
- Biological terminology recognition.
- Keyterm prompting.
- Turn detection.
- Interruption handling.
- End-to-end latency.
- Account availability and cost.

Scribe v2 Realtime may be evaluated as a compatibility alternative.

Do not run Groq and ElevenLabs transcription simultaneously during ordinary conversations.

ElevenLabs Realtime v1 Max may also be evaluated as a complete voice-agent alternative if the primary architecture fails and its tool-calling capabilities can be integrated reliably.

### 10.9 Spatial Function Calling

The AI must interact with the real application through validated function calls.

Potential runtime tools include:

- get_scene_context
- find_anatomical_instances
- get_anatomy_info
- highlight_instance
- highlight_category
- clear_highlights
- focus_instance
- confirm_target
- isolate_instance
- extract_instance
- restore_instance
- switch_specimen
- reset_specimen

These are conceptual application tool names. Implement the required subset using actual supported Lens Studio APIs.

Each tool must have a clearly defined input schema and execution result.

The application must validate anatomical instance IDs, interaction permissions, current specimen state and user intent.

Use fresh scene context for actions dependent on viewer-relative positions.

The AI must never claim that a spatial action succeeded before receiving a successful execution result.

Require clear user intent before executing disruptive actions such as moving objects, switching specimens or resetting the scene.

Prevent stale or cancelled tool calls from changing the scene after the user has interrupted or changed their request.

### 10.10 Conversation and Response Style

All conversations must be conducted in English.

Default to one or two short, natural sentences per response.

Keep most responses between 10 and 35 words.

Short confirmation questions may contain fewer words.

Prioritize clarity over completeness and natural dialogue over exhaustive explanation.

Answer the user's question directly.

Use accessible everyday English.

Introduce scientific terminology naturally.

Provide additional detail only when requested or genuinely necessary.

Avoid long monologues, textbook-style explanations, repetitive introductions, unnecessary follow-up questions and unsolicited lectures.

The AI should speak naturally and then allow the user to continue exploring.

The experience should feel like a conversation, not a presentation.

### 10.11 Conversation State and Interruption Handling

Maintain application-controlled session state independently of provider-specific conversation history.

Preserve:

- Relevant recent conversation history.
- Active specimen identity.
- Recent anatomical references.
- Current selection.
- Current highlight.
- Extracted structures.
- Pending target confirmation.
- Previously rejected target candidates.
- Recent educational explanations.

Keep conversation context bounded and relevant.

Support natural follow-up questions without requiring users to repeat anatomical names.

When the user interrupts, stop or cancel the current audio response where supported.

Do not allow cancelled responses to execute stale scene actions.

Prevent microphone feedback and assistant self-triggering.

Provide explicit user control over whether the voice session is active.

### 10.12 Voice Interface

Use a minimal, futuristic holographic voice indicator integrated into the spatial experience.

Represent the following states:

- Idle.
- Listening.
- Processing.
- Speaking.
- Unavailable.

Use restrained luminous rings, subtle waveform motion or soft breathing effects.

The interface must clearly communicate microphone activity.

Keep the voice conversation in a dedicated, compact holographic window anchored beside the specimen. Stream the learner's recognized English speech and the companion's spoken English replies into clearly differentiated messages. Keep a short recent history in memory and let the learner reopen it after manual collapse or an inactivity fade.

Use curved, translucent framing, thin luminous dividers, refined motion, and restrained cyan, teal, violet and soft magenta accents. Make voice state legible and keep the cell visually dominant. The anatomical information card remains a separate factual reference. Verify the lightweight window in Interactive Preview before the final holographic UI polish.

The preferred interaction is a user-controlled conversation mode that allows natural consecutive spoken questions.

Push-to-talk is an acceptable compatibility fallback.

### 10.13 Audio Processing and Playback

Use supported Lens Studio microphone capture, audio processing and dynamic playback APIs.

Evaluate the Remote Service Gateway package's MicrophoneRecorder, AudioProcessor and DynamicAudioOutput helpers where applicable.

Verify audio encoding, sample rate, channel count and streaming requirements for every provider.

Normalize and resample audio only when necessary.

Use compatible PCM audio streaming when supported.

Avoid unnecessary encoding and decoding stages.

Buffer audio carefully to prevent playback gaps while minimizing latency.

Never assume that a desktop browser or Node.js audio SDK can run directly inside the Lens Studio runtime.

### 10.14 Credentials and Secure Networking

Development credentials are available in the project-root `.env` file.

Environment variables:

- GEMINI_API_KEY
- GROQ_API_KEY
- ELEVENLABS_API_KEY

These credentials are for trusted local development tools and secure backend services only.

Do not print, log, expose, commit or hard-code their values.

Do not embed private API keys into Lens Studio scripts, assets, project settings or distributed Lens packages.

Use the official Snap Gateway credential mechanism when operating through the Remote Service Gateway.

Treat Gateway tokens as confidential and exclude them from the public repository.

For direct provider integrations, use an appropriate secure backend proxy or supported short-lived authentication mechanism.

Use HTTPS and secure WebSocket connections.

Respect all applicable SPECS microphone, sensitive-data and external-connectivity permissions.

Maintain a public `.env.example` containing variable names without credential values.

Verify that secrets are excluded from version control before committing.

### 10.15 Technical Feasibility Testing

Validate the complete voice pipeline before implementing the full conversational experience.

First, verify the official Snap Gateway Gemini Live integration with actual computer microphone input and actual audio playback in SPECS Interactive Preview.

Test:

- Microphone capture.
- Successful provider authentication.
- Real spoken English input.
- Natural spoken English output.
- Conversation continuity.
- Actual function calls.
- Actual instance-specific highlighting.
- Successful tool execution acknowledgement.
- Ambiguous target confirmation.
- User interruption handling.
- Network failure recovery.

Then evaluate the modular Groq, Gemini and ElevenLabs pipeline if necessary.

Compare actual results using:

- Time from the end of user speech to the first audible response.
- Function execution latency.
- Speech recognition accuracy.
- Scientific terminology recognition.
- Naturalness of speech.
- Conversation continuity.
- Reliability.
- Recovery behavior.
- Integration complexity.
- API usage and cost.

Target an audible response within approximately one second for straightforward requests when practical, and within approximately two seconds for ordinary tool-assisted requests.

These are performance targets, not verified measurements.

Collect actual measurements before making performance claims.

Do not select providers solely according to advertised inference or synthesis latency.

### 10.16 Preview Fallback Strategy

If the primary Gemini Live integration fails, evaluate the modular voice pipeline.

If buffered transcription produces inadequate conversational fluidity, evaluate streaming transcription through ElevenLabs Scribe.

If direct microphone capture is unavailable in Interactive Preview, investigate supported external audio capture or a desktop audio bridge.

Any external bridge must preserve genuine speech input, genuine AI reasoning and actual scene actions.

Use developer-only text input as a last-resort testing mechanism.

Do not introduce a permanent keyboard or chatbot interface into the intended SPECS experience.

Do not present simulated speech, scripted AI responses or hard-coded target selection as a genuine live AI demonstration.

Clearly document Preview-only substitutes and untested physical-device capabilities.

### 10.17 Graceful Degradation

Manual specimen exploration must remain functional when external AI services are unavailable.

Handle provider timeouts, network errors, authentication failures and usage limits gracefully.

Avoid aggressive automatic retries and duplicate speech responses.

Preserve valid spatial state during provider failures.

If provider switching is implemented, retain relevant application-controlled conversation context and scene state.

Do not require every alternative provider to be fully integrated before the primary experience is complete.

### 10.18 Final Implementation Priority

P0:

- Official Gemini Live feasibility test.
- One reliable, genuinely conversational voice architecture.
- Dynamic scene context.
- Validated spatial function calling.
- Concise natural English responses.
- Real Interactive Preview verification.

P1:

- Groq-based transcription and alternative reasoning.
- ElevenLabs premium voice synthesis.
- Provider abstraction and fallback switching.
- Improved streaming and interruption handling.

P2:

- Additional provider comparisons.
- More advanced voice customization.
- Additional pronunciation optimization.
- More sophisticated conversation recovery.

Do not delay a working core experience to integrate unnecessary providers.

The final architecture must be selected using actual integration results rather than assumptions or marketing claims.

\## 11. Biological Knowledge Base



MICROSCAPE is an educational hackathon experience.



Research-grade scientific reconstruction is not required.



However, biological names, primary functions and major anatomical relationships should be reasonably accurate.



Use the existing prepared anatomical metadata as the initial knowledge base.



Keep biological explanations separate from scene-instance metadata.



The AI companion should retrieve relevant factual information before explaining biological structures.



It may paraphrase factual content naturally rather than reading database entries verbatim.



Avoid inventing:



\- Anatomical structures.

\- Biological functions.

\- Scientific measurements.

\- Experimental findings.

\- Scientific references.



Clearly distinguish simplified educational representations from literal biological anatomy when relevant.



Do not imply that model colors represent the actual natural colors of microscopic structures.



A small curated local knowledge base is sufficient for the MVP.



Do not introduce vector databases, complex RAG infrastructure or unnecessary external research services unless a concrete requirement justifies them.



\---



\## 12. Prepared Biological Assets



\### 12.1 Asset Source



MICROSCAPE reuses educational 3D biological models from the Cell Atelier project.



Original repository:



https://github.com/Irissunsun/cell-atelier



The original assets have been audited and the animal-cell model has been optimized and restructured specifically for MICROSCAPE.



Preserve the original MIT license and required attribution.



Do not modify original third-party source files unnecessarily.



\### 12.2 Prepared Animal Cell



The animal cell is the primary hero specimen.



Recorded asset preparation results:



\- Original triangle count: 403,244.

\- Optimized hero triangle count: 79,942.

\- Geometry reduction: approximately 80.2%.

\- Gallery preview triangle count: 27,150.

\- Anatomical meshes: 15.

\- Scene nodes: 16.

\- Original anatomy categories preserved: 11.

\- Material colors preserved: 12.

\- Selectable anatomical instances: 14.

\- Extractable anatomical assemblies: 9.

\- Four independently addressable mitochondria.



Hero GLB file size: 1,424,936 bytes.



Gallery preview GLB file size: 500,580 bytes.



Blender source file size: 1,066,087 bytes.



\### 12.3 Existing Validation



The prepared asset validation reports confirm:



\- Successful GLB reimport into Blender.

\- Independent movement of all four mitochondria.

\- Independent rotation and scaling of mitochondria.

\- Restoration to original transforms.

\- Isolated highlighting of individual mitochondria.

\- Correct nucleus and nucleolus relationship.

\- Preserved original anatomy categories.

\- Preserved material colors.

\- Preservation of all 223 pre-existing source files according to recorded hashes.



These results apply to the Blender and GLB preparation environment.



Lens Studio import, runtime interaction behavior, Preview performance and physical-device performance have not yet been validated.



\### 12.4 Anatomical Hierarchy



Preserve the existing semantic anatomical hierarchy.



Important structures include:



\- Plasma membrane.

\- Cytoplasm.

\- Nucleus.

\- Nucleolus.

\- Endoplasmic reticulum.

\- ER-bound ribosomes.

\- Golgi apparatus.

\- Mitochondrion 01.

\- Mitochondrion 02.

\- Mitochondrion 03.

\- Mitochondrion 04.

\- Centrioles.

\- Cytoskeleton.

\- Free ribosomes.

\- Vesicles.



Use the actual instance manifest as the authoritative source for exact identifiers, parent relationships and interaction permissions.



The nucleus and nucleolus must maintain their logical relationship.



ER-bound ribosomes must move with their associated endoplasmic reticulum assembly.



Tiny repetitive structures may remain logically grouped.



Not every visible mesh needs to be independently extractable.



The current cell is a simplified cutaway educational model.



Missing anatomical categories and independently inaccessible substructures must not be presented as implemented features.



\### 12.5 Asset Handling



The prepared assets are located in:



`source-assets/`



Important files include:



\- `models/animal-cell.glb`

\- `models/animal-cell-preview.glb`

\- `models/animal-cell.blend`

\- `metadata/specimens.json`

\- `metadata/anatomy.json`

\- `metadata/instances.json`

\- `ASSET\_PREPARATION\_REPORT.md`

\- `validation.json`

\- `renders/`

\- `scripts/`

\- `LICENSE`



Do not regenerate or redesign approved assets unless a specific runtime compatibility issue requires it.



Do not import Blender source files, preparation scripts or reference renders into the runtime application unnecessarily.



Import the required GLB models through supported Lens Studio workflows.



Preserve anatomical node identities and parent-child relationships.



Do not assume that glTF custom properties survive import.



Bind semantic metadata to actual imported scene objects.



Capture native Lens Studio local transforms after import for reliable restoration.



Verify actual imported dimensions and coordinate conventions before applying scale conversion.



\---



\## 13. Future Specimen Collection



The original Cell Atelier collection provides seven potential specimens:



1\. Animal cell.

2\. Plant cell.

3\. Cyanobacterium.

4\. Neuron.

5\. Neutrophil.

6\. Mature red blood cell.

7\. Sperm cell.



The animal cell is the initial implementation priority.



The plant cell is the preferred second major specimen.



Additional specimens should be integrated only after the reusable interaction and AI architecture is functional.



The remaining models require their own preparation, optimization, semantic validation and runtime testing.



Do not assume that every original model is already optimized or interaction-ready.



Potential future expansion includes:



\- Detailed mitochondrion models.

\- Chloroplast inspection.

\- Biological scale comparison.

\- Molecular structures.

\- DNA.

\- ATP synthase.

\- Bacterial models.

\- Bacteriophages.



These additions must not delay completion of the primary experience.



\---



\## 14. Visual and Spatial Design Direction



MICROSCAPE should present biology through a premium futuristic spatial interface language.



The overall experience should feel like a scientific tool from the near future: elegant, clean, intelligent, lightweight and visually advanced.



The design should not feel like a classroom app, a conventional game HUD or a flat mobile interface floating in space.



It should feel like a refined holographic laboratory system built for spatial computing.



\### 14.1 Overall Aesthetic



The visual identity should combine:



\- Futuristic holographic interface design.

\- Curved spatial surfaces and softly arced UI panels.

\- Premium scientific visualization.

\- Subtle translucency and luminous edge treatment.

\- High-tech but calm visual language.

\- Clean composition with strong spatial hierarchy.

\- A sense of precision, elegance and advanced technology.



The experience should feel futuristic without becoming noisy, flashy or visually exhausting.



Aim for a “next-generation scientific instrument” aesthetic rather than a science-fiction fantasy dashboard.



\### 14.2 Interface Style



Menus, cards and interface elements should appear as lightweight holographic surfaces in space.



The interface should feel:



\- Slightly curved rather than perfectly flat.

\- Semi-transparent but still readable.

\- Layered and depth-aware.

\- Softly illuminated rather than harshly glowing.

\- Spatially integrated with the specimen.

\- Minimal and refined.

\- Visually futuristic without overwhelming the biological models.



Preferred interface qualities:



\- Rounded corners.

\- Curved or gently arced panels.

\- Thin luminous outlines.

\- Soft inner glow or edge glow.

\- Subtle glass-like translucency.

\- Layered panel depth.

\- Floating interface elements with stable world anchoring.

\- Smooth animated transitions.

\- Focus states that feel precise and elegant.



\### 14.3 Color and Light Language



Use a restrained futuristic palette.



Preferred accent families include:



\- Cyan.

\- Teal.

\- Electric blue.

\- Soft violet.

\- Subtle magenta accents.



Use these accents selectively for UI, highlights and interaction states.



The biological models must remain the visual hero, so the interface should support them rather than compete with them.



Base interface tones should lean toward:



\- Transparent white.

\- Soft cool gray.

\- Light cyan transparency.

\- Dim blue-violet glow.

\- Neutral glass-like translucency.



Avoid oversaturating the scene.



Color should communicate state clearly:



\- Neutral idle state.

\- Soft glow for hover.

\- Stronger luminous edge for selection.

\- Distinct confirmation color for AI target resolution.

\- Gentle warning or unavailable state when needed.



\### 14.4 Motion and Interaction Feel



The interface should feel alive in a subtle, futuristic way.



Use restrained motion design such as:



\- Smooth fade-ins and fade-outs.

\- Gentle scale and opacity transitions.

\- Slight panel drift or settling motion.

\- Soft pulse or breathing glow for active voice states.

\- Delicate highlight sweeps.

\- Spatial snap animations that feel magnetic and precise.

\- Graceful restore animations for organelles.



All motion should feel controlled, premium and calm.



Avoid abrupt pops, aggressive flashing, exaggerated bounce or overly playful motion.



\### 14.5 Menu Design



The specimen gallery and core menus should feel holographic and spatially native.



Menu design goals:



\- Slightly curved menu layout.

\- Spatial arrangement that wraps gently around the user’s comfortable viewing zone.

\- Clear depth separation between primary and secondary UI.

\- Miniature specimen previews presented like curated scientific artifacts.

\- A premium showcase feel rather than a utilitarian file browser.



The gallery should resemble a futuristic collection interface, not a list of buttons.



Each specimen option should feel like a carefully presented object with subtle holographic framing.



Avoid cluttered menu layouts or dense interface grids.



\### 14.6 Information Cards



Information cards should be small, elegant and holographic.



They should feel like contextual scientific overlays rather than pop-up windows.



Each card should:



\- Appear near the relevant structure without blocking it.

\- Use a lightly curved surface.

\- Maintain excellent readability.

\- Use concise text only.

\- Include subtle visual hierarchy.

\- Support a premium futuristic look through translucency, glow and spacing.



Cards should never dominate the scene.



They should act like intelligent annotations that briefly assist the user and then get out of the way.



\### 14.7 Voice and AI Presence



The AI companion’s presence should also reflect the futuristic design language.



The AI should feel embedded into the environment through subtle visual signals rather than represented by a large cartoon avatar or intrusive assistant window.



Preferred voice-interface cues include:



\- A small curved holographic listening indicator.

\- Soft pulse animations while listening.

\- Calm glow shifts while processing.

\- Minimal wave or ring feedback during speech.

\- Elegant confirmation highlights for referenced anatomical targets.



The AI’s visual presence should feel ambient, intelligent and spatially integrated.



\### 14.8 Relationship Between UI and Biology



The biological specimens are the hero.



The futuristic UI exists to frame, clarify and elevate the specimen, not to overshadow it.



The UI should help the user feel that they are operating an advanced biological visualization system.



The cell, organelles and extraction interactions must remain the primary source of visual delight.



If visual design choices create competition between the interface and the specimen, favor the specimen.



\### 14.9 Spatial Design Principles



Design for optical see-through spatial computing.



This means:



\- Keep important interface elements within comfortable viewing regions.

\- Avoid excessive vertical stacking of UI.

\- Avoid placing dense text far from the main subject.

\- Use depth intentionally.

\- Keep interactions comfortable at typical tabletop distances.

\- Use world-anchored interface elements where possible.

\- Avoid large head-locked dashboards.



The interface should feel stable, readable and physically believable in the user’s space.

Readable functional typography takes precedence over decorative visual density. The learner must be able to read essential information at ordinary working distances without zooming in or moving unusually close.

Anatomical information cards use stable, viewport-aware placement so the specimen, detached anatomy and important controls remain visible. A subtle leader identifies the relevant anatomy. Keep a readable placement when it remains valid and prioritize the selected structure when the available view is crowded.

All seven specimens use concise English anatomy cards based on the original Cell Atelier educational entries and documented local supplements. Cards and AI facts share specimen-specific content. Cards are available offline, preserve the distinction between modeled anatomy and educational illustration, and show descriptions at a readable fixed type size.

A guided cellular walkthrough narrates an overview or a reviewed biological pathway in ordered segments. It owns only educational state and temporary highlights. A walkthrough preserves all specimen and anatomy transforms, including detached anatomy. Explicit physical inspection remains a separate request. Preserve learner control with Pause, Resume, step navigation and Stop, and verify audible synchronization in genuine Preview voice acceptance.

At the learner's explicit request, the AI may detach an approved assembly, place it in a clear inspection area, enlarge it within supported limits, and rotate it once or continuously. Ambiguous targets require confirmation before movement. Manual manipulation and the Stop action take precedence. Stopping rotation leaves the part detached at its current pose. Restore uses the assembly's exact native parent and local transform. Outcome messages follow the actual application status.

Default to World Anchored mode. Workspace Lock is an optional spatial frame that softly follows substantial changes in the learner's viewing direction. It preserves the biological arrangement, independent manipulation and current conversation. Recenter adjusts framing while preserving the specimen pose and scale. Unlocking leaves the workspace at its current world-space pose.

MICROSCAPE must maintain readable functional typography, recognizable interactive controls and coherent spatial composition across supported Preview viewport configurations and representative bright, dark and visually complex environments. Essential information must not depend on dark backgrounds, thin decorative strokes or unusually close viewing distances to remain readable. Viewport changes must not unnecessarily shrink functional text or disrupt biological exploration.

MICROSCAPE must keep grabbing, dragging, extraction, restoration and workspace following responsive during ordinary exploration. Essential controls must stay aligned with their hit targets and settle after meaningful layout changes. Repeated interactions and specimen switches must keep active resources bounded. Verify these requirements in matched Interactive Preview runs and record any remaining device-dependent limits.



\### 14.10 Visual Reference Keywords



Use the following visual keywords as stylistic guidance throughout design and implementation:



\- Futuristic

\- Holographic

\- Curved

\- Spatial

\- Glass-like

\- Luminous

\- Minimal

\- Premium

\- Elegant

\- Scientific

\- Advanced

\- Precise

\- Ambient

\- Clean

\- Refined



\### 14.11 Avoid



Avoid the following visual directions:



\- Flat 2D mobile-app style panels.

\- Boxy or rigid interface shapes.

\- Dense dashboard interfaces.

\- Heavy opaque windows.

\- Excessive neon overload.

\- Chaotic sci-fi decoration.

\- Gamer HUD aesthetics.

\- Cartoonish holograms.

\- Loud visual effects.

\- Overuse of particles or bloom.

\- Interface elements that obscure the specimen.

\- Conventional educational slide aesthetics.



The desired result is a refined future-facing scientific interface that feels believable, elegant and distinctly spatial.



\## 15. Interaction Design Principles



Natural hand interactions and conversational interactions should complement each other.



The user should always retain direct control of the experience.



Provide reliable visual feedback for:



\- Hover.

\- Selection.

\- Highlighting.

\- Active manipulation.

\- Successful extraction.

\- Restoration readiness.

\- Successful restoration.

\- AI target confirmation.



Avoid accidental selection when the intended action is whole-specimen manipulation.



Prevent large membrane or cytoplasm colliders from unnecessarily blocking smaller anatomical structures.



Use logical interaction targets and suitable collider geometry.



Keep important interactions comfortable and discoverable.



Provide recovery mechanisms for lost, misplaced or difficult-to-reach objects.



Do not require precise gestures that are unnecessarily difficult to perform.



Use the official AR design guidance from the Devpost skill pack and CLAD.



\---



\## 16. Recommended Application Architecture



Implement a modular and reusable architecture.



Potential subsystems include:



\### Core



\- Application bootstrap.

\- Application state.

\- Session management.

\- Error handling.



\### Specimens



\- Specimen catalog.

\- Specimen loading.

\- Active specimen management.

\- Spatial placement.

\- Asset lifecycle.



\### Anatomy



\- Anatomical type database.

\- Anatomical instance registry.

\- Scene object bindings.

\- Original transform registry.



\### Interaction



\- Selection controller.

\- Highlight controller.

\- Extraction controller.

\- Manipulation controller.

\- Restoration controller.



\### Spatial



\- Scene context builder.

\- Viewer-relative position calculation.

\- Visibility estimation.

\- Spatial reference resolution.



\### AI



\- Conversation orchestrator.

\- Conversation memory.

\- Target confirmation.

\- Provider abstraction.

\- Gemini Live provider.

\- Alternative voice provider.

\- Spatial tool registry.

\- Tool validation.

\- Biological knowledge retrieval.



\### Audio



\- Microphone capture.

\- Voice activity management.

\- Speech playback.

\- Audio session state.

\- Permission handling.



\### Interface



\- Specimen gallery.

\- Information cards.

\- Voice state indicator.

\- Contextual controls.

\- Recovery and reset controls.



\### Testing



\- Deterministic logic tests.

\- Scene interaction tests.

\- LEAF scenarios.

\- AI integration tests.

\- Preview regression tests.



The exact file names and module boundaries may be adjusted to match supported Lens Studio workflows.



Do not introduce unnecessary abstractions or enterprise-scale infrastructure.



Prioritize clear responsibilities, predictable behavior and practical hackathon development.



\---



\## 17. Verified Development Environment



The environment audit reported the following configuration:



| Component | Status |

|---|---|

| Operating system | Windows |

| Lens Studio | 5.25.0 |

| Lens Studio build | 26111423 |

| CLAD | 5.25.0 |

| Lens Studio MCP | Connected and responding |

| Exposed MCP tools | 42 |

| Project template | SPECS Base Template |

| Project target | Spectacles |

| InteractionKit | 4.0.0 |

| UIKit | 4.0.0 |

| Motion | 4.0.0 |

| Icons | 4.0.0 |

| Device tracking | World |

| Preview device | SPECS 27 |

| Preview input | Interactive |

| Preview environment | Evening Room |

| Mouse interactor | Available |

| Devpost skill pack | Installed |

| plan-lens skill | Available |

| LEAF MCP tools | Available |

| LEAF framework | Not installed |

| Prepared animal-cell assets | Available |

| Animal-cell Lens Studio import | Pending |



The working Lens Studio project is:



`MICROSCAPE.esproj`



The project is located at:



`C:\\Users\\mrama\\OneDrive\\Belgeler\\Projects\\MICROSCAPE`



The installed Devpost skill pack is:



`challengepost/learn-specs`



Recorded skill pack commit:



`5d8bc0800346d38e468c29b15afcb7ca92280005`



The plan-lens skill is located at:



`.agents/skills/plan-lens/SKILL.md`



Actual Lens Studio MCP calls have confirmed connectivity.



The environment audit did not validate complete runtime behavior, interaction performance or external voice API connectivity.



Do not upgrade or downgrade the working Lens Studio, CLAD, InteractionKit or UIKit versions without explicit approval.



\---



\## 18. Hardware and Preview Constraints



We do not own physical SPECS hardware.



All current development and validation must use SPECS Interactive Preview.



Use available supported input simulation mechanisms, including the mouse interactor where appropriate.



Design interactions for SPECS rather than treating desktop mouse interaction as the final product experience.



Clearly distinguish:



\- Actual application behavior.

\- Preview-tested behavior.

\- Simulated input.

\- Hardware-dependent functionality.

\- Untested physical-device behavior.



Do not fabricate device performance measurements.



Do not claim physical hand-tracking validation when only simulated input has been tested.



Do not claim microphone, speaker, eye-tracking or networking behavior that has not been verified.



Use the official Preview limitations documented in the installed Devpost skill pack.



\---



\## 19. Development Priorities



\### P0 — Essential Hackathon Experience



\- Functional SPECS application.

\- Approved animal-cell model imported into Lens Studio.

\- World-anchored specimen.

\- Whole-specimen manipulation.

\- Independent anatomical selection.

\- Instance-specific highlighting.

\- Individual organelle extraction.

\- Independent extracted-part manipulation.

\- Restoration and reset.

\- Minimal contextual information cards.

\- Minimal specimen selection interface.

\- Natural English speech input.

\- Natural English spoken responses.

\- Conversation history.

\- Dynamic spatial scene awareness.

\- Ambiguous target confirmation.

\- Actual AI-triggered scene actions.

\- Reliable Interactive Preview demonstration.



\### P1 — Experience Expansion



\- Plant cell.

\- Expanded specimen gallery.

\- Additional Cell Atelier specimens.

\- Improved restoration indicators.

\- Multiple extracted structures.

\- Additional AI scene actions.

\- Improved voice interruption handling.

\- Biological comparisons.

\- Enhanced animations and sound feedback.

\- Additional automated tests.



\### P2 — Optional Enhancements



\- Detailed organelle models.

\- Independent sub-organelle highlighting.

\- Scale exploration.

\- Molecular structures.

\- Biological process animations.

\- Advanced comparison modes.

\- Additional educational content.



P2 features must not compromise the reliability or completion of P0.



Feature priorities may be refined during the official learner-led design interview.



Do not silently change the core product vision.



\---



\## 20. Development Workflow



Follow the official Devpost Learn SPECS workflow.



\### Phase 1 — Product Planning



\- Read this project context.

\- Read the prepared asset report.

\- Read relevant installed skill documentation.

\- Conduct the official plan-lens interview.

\- Review relevant AR design principles.

\- Identify unresolved product decisions.

\- Create the official design brief.

\- Obtain project-owner approval before implementation.



\### Phase 2 — Testing Infrastructure



\- Install a compatible LEAF framework.

\- Configure Preview execution.

\- Verify framework readiness.

\- Preserve the working development environment.



\### Phase 3 — Asset Integration



\- Import the animal-cell hero model.

\- Verify materials.

\- Verify scale and orientation.

\- Validate scene hierarchy.

\- Bind semantic anatomy metadata.

\- Verify independent highlighting.

\- Verify basic movement and restoration.



\### Phase 4 — Voice AI Feasibility



\- Verify microphone or supported Preview audio input.

\- Test provider communication.

\- Test real spoken responses.

\- Test one actual spatial action.

\- Test basic conversational continuity.

\- Select the final voice architecture based on observed results.



\### Phase 5 — Spatial Interaction System



\- Implement selection.

\- Implement highlighting.

\- Implement extraction.

\- Implement independent manipulation.

\- Implement restoration.

\- Implement reset and recovery behavior.



\### Phase 6 — Spatial AI Companion



\- Implement dynamic scene context.

\- Implement conversation memory.

\- Implement target resolution.

\- Implement target confirmation.

\- Implement validated tool calling.

\- Integrate biological knowledge.

\- Refine conversational personality.



\### Phase 7 — Interface and Gallery



\- Implement specimen selection.

\- Implement contextual information cards.

\- Implement voice-state feedback.

\- Refine interaction discoverability.

\- Improve overall visual composition.



\### Phase 8 — Specimen Expansion



\- Prepare additional biological models.

\- Integrate the plant cell.

\- Reuse the established interaction system.

\- Reuse the established AI architecture.

\- Integrate further specimens when practical.



\### Phase 9 — Validation and Polish



\- Execute automated tests.

\- Conduct actual Preview interaction tests.

\- Review visual quality.

\- Resolve blocking runtime errors.

\- Improve usability.

\- Verify failure and recovery behavior.



\### Phase 10 — Competition Submission



\- Finalize repository.

\- Preserve required Devpost documents.

\- Write project documentation.

\- Record a compelling demonstration.

\- Document technical limitations.

\- Prepare the final English-language submission.



Complete a working vertical slice before expanding the feature set.



\---



\## 21. Testing and Acceptance Criteria



Use actual Lens Studio MCP tools, CLAD and compatible LEAF testing mechanisms.



Install a compatible LEAF 4.0.x framework release using supported workflows.



Configure tests for Interactive Preview.



\### Asset Validation



Verify:



\- Successful GLB import.

\- Expected anatomical mesh bindings.

\- Preserved material appearance.

\- Correct model orientation.

\- Appropriate display dimensions.

\- Preserved parent-child relationships.

\- Independent mitochondrion identities.



\### Interaction Validation



Verify:



\- Selection of a specific anatomical instance.

\- Independent highlighting.

\- Clearing highlights.

\- Independent organelle extraction.

\- Independent movement.

\- Independent rotation.

\- Independent scaling.

\- Restoration to original local transforms.

\- Correct restoration after whole-cell manipulation.

\- Preservation of unrelated structures.

\- Reliable reset behavior.



\### AI Validation



Verify:



\- Spoken English input.

\- Natural spoken English output.

\- Actual provider communication.

\- Correct anatomical target resolution.

\- Instance-specific highlighting.

\- Ambiguous target confirmation.

\- Correct handling of positive confirmation.

\- Correct handling of rejected candidates.

\- Correct interpretation of follow-up questions.

\- Updated spatial context after specimen rotation.

\- Biological answers grounded in the knowledge base.

\- Rejection of invalid scene actions.

\- Accurate reporting of tool execution results.



\### Reliability Validation



Verify:



\- Manual exploration without AI availability.

\- Network error handling.

\- API failure handling.

\- Microphone permission handling.

\- Recovery from interrupted conversations.

\- Stable specimen state.

\- No uncontrolled audio feedback loops.

\- No blocking runtime errors.



\### Performance Validation



Collect actual Preview performance measurements where supported.



Investigate:



\- Geometry complexity.

\- Draw calls.

\- Material cost.

\- Transparency.

\- Active specimen count.

\- Asset loading behavior.

\- Voice response latency.



Do not describe estimated performance as measured performance.



Do not present passing unit tests as proof of physical-device compatibility.



\---



\## 22. Security and Privacy



Never expose private API keys, authentication tokens or credentials.



Do not commit:



\- Gemini API keys.

\- Groq API keys.

\- MCP authentication tokens.

\- Private environment files.

\- Personal account credentials.



Use supported secure service integrations or an appropriate backend proxy where required.



Do not assume that a local environment file automatically protects credentials embedded in a deployed Lens.



Clearly communicate microphone activity.



Only transmit the information necessary for the current AI interaction.



Prefer structured virtual-scene metadata over unnecessary transmission of camera imagery.



Do not implement unnecessary user tracking or persistent personal profiles.



Manual biological exploration must remain available when external AI services are unavailable.



\---



\## 23. Repository Organization



Maintain a clean and understandable project structure.



The project root should contain:



\- MICROSCAPE.esproj

\- PROJECT\_CONTEXT.md

\- README.md

\- AGENTS.md, where appropriate.

\- .gitignore

\- Assets/

\- Packages/

\- source-assets/

\- devpost/

\- docs/

\- tests/

\- Installed agent skills and supported configuration files.



Preserve the native Lens Studio project structure.



Do not manually restructure editor-managed files without a supported reason.



Keep original source assets separate from generated runtime assets.



The source-assets directory contains prepared models, metadata, validation records and asset preparation tools.



The devpost directory contains required competition planning documents.



The docs directory contains implementation reports, architectural documentation, validation results and known limitations.



Use the installed Lens Studio and CLAD workflows for project modifications.



Keep private local configuration and credentials out of the public submission repository.



\---



\## 24. Demonstration Strategy



The demonstration should immediately communicate the central product innovation.



Show actual application behavior within SPECS Interactive Preview.



A preferred opening interaction is:



User: "What's that orange thing inside the cell?"



The AI highlights a specific mitochondrion.



AI: "This one?"



User: "Yeah. Can I take it out?"



AI: "Sure. Grab it and pull it toward you."



The user extracts the mitochondrion and inspects it independently.



AI: "That's a mitochondrion. It helps the cell produce ATP."



The user asks a natural follow-up question.



The companion responds using conversation history and the current anatomical context.



The demonstration should establish:



\- Real three-dimensional anatomy.

\- Natural voice interaction.

\- Spatial reference understanding.

\- Actual AI-controlled highlighting.

\- Individual organelle extraction.

\- Contextual memory.

\- Independent spatial manipulation.

\- Educational value.



Show the strongest working features rather than presenting an extensive list of unfinished functionality.



Keep the demonstration concise and aligned with the current competition requirements.



Do not present scripted or simulated AI behavior as actual live AI functionality.



\---



\## 25. Engineering Rules



All development agents must follow these rules:



1\. Read this document before making significant project changes.

2\. Follow the installed official Devpost planning workflow.

3\. Use relevant CLAD skills for SPECS development.

4\. Use actual Lens Studio MCP tools wherever applicable.

5\. Respect the existing verified environment.

6\. Preserve approved assets unless modification is justified.

7\. Prioritize a working vertical slice.

8\. Validate critical integrations early.

9\. Avoid unnecessary architectural complexity.

10\. Keep project content exclusively in English.

11\. Preserve scientific accuracy appropriate to an educational experience.

12\. Validate all AI-triggered scene actions.

13\. Never fabricate test results or implementation status.

14\. Document actual limitations.

15\. Preserve manual exploration when AI is unavailable.

16\. Protect credentials.

17\. Preserve third-party attribution.

18\. Do not modify Windows security settings.

19\. Do not upgrade development tools without explicit approval.

20\. Do not claim physical-device validation without actual hardware.

21\. Use current supported APIs rather than inventing unsupported Lens Studio functions.

22\. Verify implementation through actual Preview behavior whenever practical.

23\. Avoid creating placeholder functionality and presenting it as complete.

24\. Ask the project owner about significant unresolved design decisions.

25\. Maintain the established MICROSCAPE product vision.



\---



\## 26. Definition of Success



MICROSCAPE is successful when a user can explore a beautiful biological specimen in their physical surroundings, naturally interact with its individual anatomical structures and have a meaningful spoken conversation with an AI companion that understands and acts upon the same spatial environment.



The user should be able to ask an imprecise question, receive a visible target confirmation, confirm the intended structure, hear a concise biological explanation, physically extract the structure, inspect it independently and continue the conversation without restarting the context.



The application should demonstrate why this experience is meaningfully better in spatial augmented reality than on a conventional screen.



The final result should feel cohesive, responsive, understandable and genuinely interactive.



\---



\## 27. Current Project Status



Completed:



\- Product concept development.

\- Initial asset research.

\- Cell Atelier asset selection.

\- Seven-specimen asset audit.

\- Animal-cell optimization.

\- Independent mitochondrial instance preparation.

\- Semantic anatomy metadata preparation.

\- Blender and GLB validation.

\- Lens Studio environment setup.

\- MCP connectivity verification.

\- CLAD compatibility verification.

\- Devpost skill pack installation.



Pending:



\- Official plan-lens design interview.

\- Official Devpost design brief.

\- Design approval.

\- LEAF framework installation.

\- Animal-cell Lens Studio import.

\- Runtime material and scale validation.

\- Spatial interaction implementation.

\- Voice API feasibility testing.

\- Spatial AI companion implementation.

\- Gallery and interface development.

\- Additional specimen preparation.

\- Preview validation.

\- Final competition submission.



\*\*Current active phase: Official product planning through the Devpost plan-lens skill.\*\*



Do not begin application implementation until the official design brief has been completed and approved.

