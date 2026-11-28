# Graph Report - src  (2026-11-28)

## Corpus Check
- 225 files · ~105,803 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: .css 2)

## Summary
- 1043 nodes · 3691 edges · 38 communities (33 shown, 5 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 61 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Lesson Content Editor
- App Shell & Auth Guard
- Curriculum Management
- Admin/Teacher/Student Creation Forms
- Import Draft Pipeline
- Student Skill Map & Home
- Content/Chapter Views & Modals
- Skills View & Chunk Types
- Auth Pages (Login/Register)
- Admin Dashboard Analytics
- Student Learn Session
- Reports & Role Home Pages
- Users Management Page
- CRUD Hooks & Error Handling
- Site Footer & Language Switcher
- Axios Client & Assignment Hooks
- Admin Entity Views (Wilaya/Admins)
- Teacher Dashboard
- Assignment Activity Types
- Chapitre CRUD
- Main Router
- Assessment Error/Progress Tracking
- Matiere (Subject) CRUD
- Lesson CRUD & Endpoints
- Student Assignment View
- Assessment & Relation Select
- Circular Timer Component
- Teacher Detail/View
- Notifications Bell
- Goals Type & Hooks
- Admin Home Dashboard
- Users Fetch Hook
- Student Activity Fetch Hook

## God Nodes (most connected - your core abstractions)
1. `api` - 83 edges
2. `handleError()` - 71 edges
3. `API_ENDPOINTS` - 71 edges
4. `SpinnerLoader()` - 39 edges
5. `CurriculumView()` - 35 edges
6. `useFatinChrome()` - 31 edges
7. `Loading()` - 29 edges
8. `SkillsView()` - 26 edges
9. `unwrapList()` - 26 edges
10. `useContentSave()` - 23 edges

## Surprising Connections (you probably didn't know these)
- `MatiereView()` --calls--> `deleteMatiere()`  [EXTRACTED]
  Pages/Admin/Matieres/MatiereView.tsx → Services/Admin/Matieres/useDeleteMatiere.tsx
- `useAddActivite()` --calls--> `handleError()`  [EXTRACTED]
  Services/Admin/Assignments/useAddAssignement.tsx → Auth-service/handleError.ts
- `useAddChapitre()` --calls--> `handleError()`  [EXTRACTED]
  Services/Admin/Chapitres/useAddChapitre.tsx → Auth-service/handleError.ts
- `useUpdateChapitre()` --calls--> `handleError()`  [EXTRACTED]
  Services/Admin/Chapitres/useUpdateChapitre.tsx → Auth-service/handleError.ts
- `useAddContent()` --calls--> `handleError()`  [EXTRACTED]
  Services/Admin/Content/useAddContent.tsx → Auth-service/handleError.ts

## Import Cycles
- None detected.

## Communities (38 total, 5 thin omitted)

### Community 0 - "Lesson Content Editor"
Cohesion: 0.06
Nodes (80): CHUNK_TYPES, chunkTypeLabel(), Field(), GOAL_LABEL, Instruction(), nextCode(), StepFooter(), STEPS (+72 more)

### Community 1 - "App Shell & Auth Guard"
Cohesion: 0.05
Nodes (48): App(), queryClient, ALert_Retourne_check_cnx(), ALert_Retourne_Login(), AuthService, safeSessionStorage, NavbarAdmin(), NavbarProps (+40 more)

### Community 2 - "Curriculum Management"
Cohesion: 0.06
Nodes (55): unwrapList(), CurriculumView(), CurriculumViewProps, ColorPicker(), COLORS, EMPTY, FatinCurriculumPage(), Form (+47 more)

### Community 3 - "Admin/Teacher/Student Creation Forms"
Cohesion: 0.06
Nodes (36): AddNewAdmin(), FormValues, Props, FormValues, Props, Props, AddNewAdmin, AddPersonne (+28 more)

### Community 4 - "Import Draft Pipeline"
Cohesion: 0.09
Nodes (49): asChunkType(), asNumberArray(), asOptionsText(), asStringArray(), asText(), CHUNK_TYPE_VALUES, correctAnswerOf(), DraftChunk (+41 more)

### Community 5 - "Student Skill Map & Home"
Cohesion: 0.10
Nodes (40): FatinSkillMap(), NodeIcon(), skillCaption(), FALLBACK_COLORS, FatinStudentHome(), FatinStudentPath(), FILTERS, LESSON_MARK (+32 more)

### Community 6 - "Content/Chapter Views & Modals"
Cohesion: 0.10
Nodes (37): ChapitresView(), AddNewContenu(), props, cardVariants, containerVariants, contentColors, ContenuView(), headerVariants (+29 more)

### Community 7 - "Skills View & Chunk Types"
Cohesion: 0.12
Nodes (30): SkillsView(), BaseChunk, Chunk, ChunkType, PracticeChunk, Prerequisite, SimpleChunk, Skill (+22 more)

### Community 8 - "Auth Pages (Login/Register)"
Cohesion: 0.10
Nodes (30): BaseUrl, FatinAuthFrame(), FatinAuthFrameProps, ForgetPassword(), LoginPage(), fieldIcon(), gradeOptions, RegisterPage() (+22 more)

### Community 9 - "Admin Dashboard Analytics"
Cohesion: 0.07
Nodes (34): COLORS, DashboardHomeAdmin(), DIFFICULTY_COLORS, PeakHour, RoleDistribution, SubjectPerformance, TopStudent, UnitByDifficulty (+26 more)

### Community 10 - "Student Learn Session"
Cohesion: 0.09
Nodes (33): CHUNK_TITLE, CORRECT_MESSAGES, FatinLearnSession(), pickMessage(), Preload, Reminder, Sheet, STEPS (+25 more)

### Community 11 - "Reports & Role Home Pages"
Cohesion: 0.17
Nodes (32): buildCsv(), csvCell(), FatinReportsPage(), RANGES, FatinAdminHome(), FatinTeacherHome(), FatinTeacherStudents(), SEVERITY (+24 more)

### Community 12 - "Users Management Page"
Cohesion: 0.09
Nodes (33): EMPTY_FORM, FatinUsersPage(), FieldError(), passwordHint(), ROLE_LABEL, ROLE_TONE, TABS, useDebounced() (+25 more)

### Community 13 - "CRUD Hooks & Error Handling"
Cohesion: 0.15
Nodes (15): handleError(), useAddStudent(), WilayaPayload, deleteWilaya(), useDeleteWilaya(), refreshWilayas(), WILAYA_KEY, updateWilaya() (+7 more)

### Community 14 - "Site Footer & Language Switcher"
Cohesion: 0.11
Nodes (11): LanguageSiteProps, AR, DetailsStudentProps, fadeInUp, modalVariants, staggerChildren, AuthLayoutProps, features (+3 more)

### Community 15 - "Axios Client & Assignment Hooks"
Cohesion: 0.18
Nodes (13): api, CONSULT_RESPONSE_KEY, fetchConsult(), ResponseEtudiant, useConsultResponseEtudiant(), Activity, ASSIGNEMENT_KEY, chapitreKey (+5 more)

### Community 16 - "Admin Entity Views (Wilaya/Admins)"
Cohesion: 0.18
Nodes (21): AdminsView(), AnalyticsView(), AddNewStudent(), DetailsStudent(), StudentView(), WilayaView(), WilayaView, createWilaya() (+13 more)

### Community 17 - "Teacher Dashboard"
Cohesion: 0.12
Nodes (22): MasteryLevel, PriorityLevel, StudentProgress, TeacherDashboard(), UnitPerformance, getdashboard(), TEACHER_DASHBOARD_KEY, TeacherDashboardType (+14 more)

### Community 18 - "Assignment Activity Types"
Cohesion: 0.14
Nodes (18): Activity, ActivityType, AddNewAssignment(), BaseActivity, FillBlankActivity, MultipleChoiceActivity, props, TrueFalseActivity (+10 more)

### Community 19 - "Chapitre CRUD"
Cohesion: 0.17
Nodes (14): AddNewChapitre(), AddNewChapitreProps, ChapitresView(), UpdateChapitre(), UpdateChapitreProps, typeChapitre, useAddChapitre(), useDeleteChapitre() (+6 more)

### Community 20 - "Main Router"
Cohesion: 0.10
Nodes (18): AdminsView, AnalyticsView, AssessmentView, AssignemnetViewAdmin, ChapitreView, Content, FatinContentPage, FatinCurriculumPage (+10 more)

### Community 21 - "Assessment Error/Progress Tracking"
Cohesion: 0.18
Nodes (13): AssessmentError, LogAnswerParams, ProgressParams, addError(), useAddError(), ERRORS_KEY, getErrors(), useGetErrors() (+5 more)

### Community 22 - "Matiere (Subject) CRUD"
Cohesion: 0.24
Nodes (11): AddNewMatiere(), AddNewMatiereProps, MatiereView(), UpdateMatiere(), UpdateMatiereProps, cardVariants, containerVariants, MatieresViewStudent() (+3 more)

### Community 23 - "Lesson CRUD & Endpoints"
Cohesion: 0.33
Nodes (8): API_ENDPOINTS, Lesson, addLesson(), useAddLesson(), getLessonById(), LESSON_DETAIL_KEY, useGetLessonById(), LESSONS_KEY

### Community 24 - "Student Assignment View"
Cohesion: 0.16
Nodes (13): AssignmentViewStudent(), Chunk, CHUNK_TYPE_COLORS, CHUNK_TYPE_ORDER, ChunkType, NextAction, SubmitAnswerResult, AssignemnetViewStudent (+5 more)

### Community 25 - "Assessment & Relation Select"
Cohesion: 0.36
Nodes (11): AssessmentView(), SkillsView(), useDeleteChunk(), getSkills(), useGetSkills(), getRelationLabel(), normalizeRelationId(), RelationItem (+3 more)

### Community 26 - "Circular Timer Component"
Cohesion: 0.21
Nodes (11): CircularTimer(), GREEN, GREEN_BG, mix(), RED, RED_BG, timeGradientBackground(), timeGradientColor() (+3 more)

### Community 27 - "Teacher Detail/View"
Cohesion: 0.22
Nodes (11): AddNewTeacher(), DetailsTeacher(), DetailsTeacherProps, fadeInUp, staggerContainer, cardHover, container, item (+3 more)

### Community 28 - "Notifications Bell"
Cohesion: 0.38
Nodes (10): AdminBell(), Bell(), Item, List(), NotificationsBell(), StudentBell(), TeacherBell(), useReportsAttention() (+2 more)

### Community 29 - "Goals Type & Hooks"
Cohesion: 0.33
Nodes (5): ContentUnit, Goal, GoalLesson, GoalType, GOALS_KEY

### Community 30 - "Admin Home Dashboard"
Cohesion: 0.25
Nodes (7): cardHover, container, DashboardAdmin(), getStatsData(), growthData, item, lineConfig

### Community 31 - "Users Fetch Hook"
Cohesion: 0.40
Nodes (5): getUsers(), GetUsersParams, useGetUsers(), UserListItem, USERS_KEY

### Community 32 - "Student Activity Fetch Hook"
Cohesion: 0.50
Nodes (4): ActivityAllType, ALL_ACTIVITY_ETUDIANT_KEY, fetchAssignmentActivities(), useGetAllActivityEtudiant()

## Knowledge Gaps
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `api` connect `Axios Client & Assignment Hooks` to `Lesson Content Editor`, `Student Activity Fetch Hook`, `Curriculum Management`, `Admin/Teacher/Student Creation Forms`, `Import Draft Pipeline`, `App Shell & Auth Guard`, `Content/Chapter Views & Modals`, `Skills View & Chunk Types`, `Admin Dashboard Analytics`, `Student Learn Session`, `Users Management Page`, `CRUD Hooks & Error Handling`, `Teacher Dashboard`, `Assessment Error/Progress Tracking`, `Lesson CRUD & Endpoints`, `Student Assignment View`, `Goals Type & Hooks`, `Users Fetch Hook`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Should `Lesson Content Editor` be split into smaller, more focused modules?**
  _Cohesion score 0.058767319636884856 - nodes in this community are weakly interconnected._
- **Why does `API_ENDPOINTS` connect `Lesson CRUD & Endpoints` to `Lesson Content Editor`, `Curriculum Management`, `Admin/Teacher/Student Creation Forms`, `Import Draft Pipeline`, `Student Skill Map & Home`, `Content/Chapter Views & Modals`, `Skills View & Chunk Types`, `Auth Pages (Login/Register)`, `Admin Dashboard Analytics`, `Student Learn Session`, `Users Management Page`, `CRUD Hooks & Error Handling`, `Axios Client & Assignment Hooks`, `Assessment Error/Progress Tracking`, `Goals Type & Hooks`, `Users Fetch Hook`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `App Shell & Auth Guard` be split into smaller, more focused modules?**
  _Cohesion score 0.050616050616050616 - nodes in this community are weakly interconnected._
- **Why does `handleError()` connect `CRUD Hooks & Error Handling` to `App Shell & Auth Guard`, `Curriculum Management`, `Admin/Teacher/Student Creation Forms`, `Content/Chapter Views & Modals`, `Skills View & Chunk Types`, `Auth Pages (Login/Register)`, `Axios Client & Assignment Hooks`, `Admin Entity Views (Wilaya/Admins)`, `Assignment Activity Types`, `Chapitre CRUD`, `Assessment Error/Progress Tracking`, `Lesson CRUD & Endpoints`, `Goals Type & Hooks`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **Should `Curriculum Management` be split into smaller, more focused modules?**
  _Cohesion score 0.06377151799687011 - nodes in this community are weakly interconnected._
- **Should `Admin/Teacher/Student Creation Forms` be split into smaller, more focused modules?**
  _Cohesion score 0.06033182503770739 - nodes in this community are weakly interconnected._