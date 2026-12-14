// Medi, the Medi Syn mascot. Art is used as supplied: never stretch, crop, flip or recolour.
// Rules: at most one mascot per screen; never on dense reading screens; only splash/reminder wink.
const POSES = {
  splash: ['07_pose_welcome-splash_wave-rx-wink.webp', 475, 759, 280],
  onboarding_plan: ['06_pose_onboarding-plan_pointing-clipboard.webp', 417, 760, 240],
  onboarding_goals: ['08_pose_onboarding-goals_checklist-pencil.webp', 401, 759, 240],
  home_greeting: ['09_home-greeting-coffee.webp', 501, 729, 120],
  study_focus: ['09_study-focus-glasses.webp', 482, 715, 160],
  quiz_correct: ['10_quiz-correct.webp', 479, 701, 180],
  quiz_wrong: ['10_quiz-wrong.webp', 372, 761, 180],
  achievement: ['11_pose_achievement_trophy.webp', 327, 794, 260],
  loading: ['12_loading-listening.webp', 353, 691, 140],
  empty: ['12_empty-state-shrug.webp', 403, 687, 160],
  error: ['12_error-oops.webp', 386, 691, 180],
  reminder: ['13_daily-reminder-wink.webp', 350, 756, 200],
  break: ['13_break-nap-on-books.webp', 468, 687, 180],
  premium: ['14_pose_premium_treasure-chest.webp', 606, 750, 240],
  tip: ['16_pose_study-tip_lightbulb_wide.webp', 328, 708, 200],
  exam: ['17_pose_exam-countdown_calendar.webp', 454, 793, 200],
  thanks: ['18_pose_thank-you_half-body.webp', 563, 703, 160],
  master: ['01_master_leaning-on-hammer_full-body.webp', 618, 1003, 340],
} as const
export type Pose = keyof typeof POSES

/** <Mascot pose="empty" /> — height defaults to the pose's suggested max height; pass h to make it smaller. */
export function Mascot({ pose, h, alt = '', eager = false, className = '' }: { pose: Pose; h?: number; alt?: string; eager?: boolean; className?: string }) {
  const [file, w, ht, max] = POSES[pose]
  const height = h ?? max
  return <img className={`mascot ${className}`} src={`./mascot/${file}`} width={Math.round((w * height) / ht)} height={height}
    alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" style={{ height, width: 'auto' }} />
}

export const SCENES = {
  finalprof: 'scene_mbbs-final-prof_exam-ward.webp',
  postgrad: 'scene_bsmmu-bangladesh_postgraduate.webp',
  mrcp: 'scene_mrcp_uk-map.webp',
  usmle: 'scene_usmle_usa-map.webp',
  progress: 'scene_progress-tracker_journey-path.webp',
  footer: 'scene_footer-banner_evening-signoff.webp',
  long: 'scene_long-case_patient-in-bed.webp',
  short: 'scene_short-case_sitting-patient.webp',
  viva: 'scene_viva_examiner-board.webp',
  written: 'scene_written_exam-hall.webp',
  osce: 'scene_osce_stations.webp',
  ospe: 'scene_ospe_lab-stations-crowd.webp',
} as const
export type SceneId = keyof typeof SCENES

/** Full illustrated scene (already contains Medi: do not add a pose on the same screen).
 *  Header: <Scene id="viva" title="VIVA" sub="..." />  Card thumbnail: <Scene id="viva" small /> */
export function Scene({ id, title, sub, small = false }: { id: SceneId; title?: string; sub?: string; small?: boolean }) {
  const footer = id === 'footer'
  return (
    <div className={`scene ${small ? 'small' : ''}`} style={{ aspectRatio: footer ? '16 / 9' : small ? '4 / 3' : '4 / 3' }}>
      <img src={`./mascot/scenes/${SCENES[id]}`} width={footer ? 1344 : 1152} height={footer ? 756 : 864} alt="" loading="lazy" decoding="async"
        style={{ objectPosition: small ? 'left center' : footer ? 'right bottom' : 'center' }} />
      {title && <div className="scene-text">{small ? <div className="scene-title">{title}</div> : <h1 className="scene-title">{title}</h1>}{sub && <p className="scene-sub">{sub}</p>}</div>}
    </div>
  )
}
