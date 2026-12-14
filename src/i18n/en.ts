import type { UiKey } from './index';

export const en: Record<UiKey, string> = {
  'app.name': 'Crash Museum',
  'app.tagline': 'Learn incident response from evidence.',
  'app.description':
    'A free browser game for practising observation, hypothesis, isolation, mitigation, and recovery using public incident reports and fictional cases.',
  'nav.label': 'Main navigation',
  'nav.museum': 'Museum',
  'nav.about': 'How to play',
  'locale.switch': '日本語に切り替える',
  'locale.button': '日本語',
  'skip.toMain': 'Skip to content',
  'museum.title': 'Museum',
  'museum.lead':
    'Pick an incident case, gather evidence, and identify the cause. Each case takes 5–15 minutes. Real incidents follow their official reports.',
  'museum.casesHeading': 'Cases',
  'museum.empty.title': 'Cases are being prepared',
  'museum.empty.body':
    'Case data is under construction. Once added, this page will show category, difficulty, and completion status before you start.',
  'about.title': 'How to play',
  'about.lead':
    'This is not a memorisation quiz. You gather evidence under time pressure, narrow down the cause, and make decisions that limit impact.',
  'about.flow.title': 'The loop of one case',
  'about.flow.briefing.title': '1. Read the situation',
  'about.flow.briefing.body':
    'Read the alert, topology, initial metrics, and change history. The cause is not revealed at the start.',
  'about.flow.investigate.title': '2. Gather evidence',
  'about.flow.investigate.body':
    'Select a node and inspect logs, metrics, and diffs. Investigation consumes virtual time.',
  'about.flow.mitigate.title': '3. Limit the impact',
  'about.flow.mitigate.body':
    'Choose from the actions the case allows. Each has effects, side effects, and delay. A restart alone never fixes the root cause.',
  'about.flow.review.title': '4. Review',
  'about.flow.review.body':
    'Submit the cause, evidence, mitigation, and permanent fix for a score out of 100. If you fail, read the debrief and retry immediately.',
  'about.scoring.title': 'Scoring',
  'about.scoring.body':
    'Diagnosis 30, evidence 20, recovery 30, impact and time 15, prevention 5. Hints deduct up to 10 from the evidence score. Speed alone is not rewarded.',
  'about.data.title': 'Data and sources',
  'about.data.body':
    'All logs and metrics are synthetic teaching data. Real incidents are checked against official postmortems or engineering posts, and the case shows the date, source, access date, and where the scenario was dramatised. No logos or long quotations are reproduced.',
  'about.accessibility.title': 'Controls and accessibility',
  'about.accessibility.body':
    'Every main action works from the keyboard. Status is shown with text and shape as well as colour. Reduced motion and phone layouts are supported.',
  'about.start': 'Choose a case in the museum',
  'footer.note':
    'Logs and metrics are synthetic teaching data. Real incidents cite official reports only.',
  'footer.source': 'Specification',
  'notFound.title': 'Page not found',
  'notFound.body':
    'The URL has changed or the page does not exist. Pick a case from the museum instead.',
  'notFound.back': 'Back to the museum',
};
