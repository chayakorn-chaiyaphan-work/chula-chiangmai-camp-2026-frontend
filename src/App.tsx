import { RosterSearch } from "./lib/useUrlFilters";
import { lazy, Suspense, useState } from "react";
import type { ComponentType } from "react";
import { Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { useMe } from "./auth/SessionProvider";
import { AuthGate, LinkGuard, RoleGuard, RoleHome } from "./auth/AuthGate";
import { LoadingState } from "./components/ui";
import { Shell, Split } from "./layouts/Shell";

/** Lazy-load a named export so each role only downloads its own pages. */
function page<M extends Record<string, unknown>>(loader: () => Promise<M>, name: keyof M) {
  return lazy(async () => ({ default: (await loader())[name] as ComponentType }));
}
function pageWith<M extends Record<string, unknown>, P extends object>(loader: () => Promise<M>, name: keyof M, props: P) {
  return lazy(async () => {
    const C = (await loader())[name] as ComponentType<P>;
    return { default: () => <C {...props} /> };
  });
}

const participant = () => import("./pages/participant/index");
const staff = () => import("./pages/staff/index");
const shared = () => import("./pages/shared/index");
const admin = () => import("./pages/admin/index");

function GroupOnly({ staffDetail = false }: { staffDetail?: boolean }) {
  const { id } = useParams();
  const term = useState("");
  const { search } = useLocation();
  return useMe().staff?.departments?.includes("GROUP") ? <RosterSearch.Provider value={term}><Split list={<MyGroupPage />} detail={id ? (staffDetail ? <StaffDetailPage /> : <ParticipantDetailPage />) : undefined} closeTo={"/staff/my-group" + search} /></RosterSearch.Provider> : <Navigate to="/staff" replace />;
}

const CampMapPage = lazy(() => import("./pages/shared/CampMapPage"));
const LinkPage = page(() => import("./pages/link/LinkPage"), "LinkPage");
const NotFoundPage = page(() => import("./pages/NotFoundPage"), "NotFoundPage");

function FeatureGuard({ feature, children }: {
  feature: "specialActivities" | "friendProfiles" | "emergencyButton";
  children: React.ReactElement;
}) {
  return useMe().features?.[feature] === false ? <Navigate to="/home" replace /> : children;
}

const HomePage = page(participant, "HomePage");
const SpecialPage = page(participant, "SpecialPage");
const SubmitEvidencePage = page(participant, "SubmitEvidencePage");
const ScoreboardPage = page(participant, "ScoreboardPage");
const GroupPage = page(participant, "GroupPage");
const FriendPage = page(participant, "FriendPage");
const MePage = page(participant, "MePage");
const EmergencyPage = page(participant, "EmergencyPage");

const StaffHomePage = page(staff, "StaffHomePage");
const MyGroupPage = page(staff, "MyGroupPage");
const StaffMePage = page(staff, "StaffMePage");
const StaffSchedule = pageWith(shared, "SchedulePage", { admin: false });
const StaffPresence = pageWith(shared, "PresencePage", { admin: false });
const StaffDirectory = pageWith(shared, "DirectoryPage", { admin: false });
const ParticipantDetailPage = page(shared, "ParticipantDetailPage");
const StaffDetailPage = page(shared, "StaffDetailPage");
const StaffSpecial = pageWith(shared, "SpecialManagePage", { admin: false });
const StaffSpecialForm = pageWith(shared, "SpecialFormPage", { admin: false });

const AdminHomePage = page(admin, "AdminHomePage");
const AdminGroupsPage = page(admin, "AdminGroupsPage");
const StaffRequestsPage = page(admin, "StaffRequestsPage");
const LineStatusPage = page(admin,"LineStatusPage");
const ManagePage = page(admin, "ManagePage");
const EvidenceQueuePage = page(admin, "EvidenceQueuePage");
const EvidenceReviewPage = page(admin, "EvidenceReviewPage");
const CheckinPage = page(admin, "CheckinPage");
const ScoreGivePage = page(admin, "ScoreGivePage");
const ScoreHistoryPage = page(admin, "ScoreHistoryPage");
const ScoreAdjustPage = page(admin, "ScoreAdjustPage");
const FacultyPage = page(admin, "FacultyPage");
const FacultyEditPage = page(admin, "FacultyEditPage");
const MainActivityFormPage = page(admin, "MainActivityFormPage");
const AnnouncementsPage = page(admin, "AnnouncementsPage");
const AnnouncementFormPage = page(admin, "AnnouncementFormPage");
const PeoplePage = page(admin, "PeoplePage");
const GroupDetailPage = page(admin, "GroupDetailPage");
const ImportPage = page(admin, "ImportPage");
const AccountsPage = page(admin, "AccountsPage");
const AccountEditPage = page(admin, "AccountEditPage");
const ParticipantEdit = pageWith(admin, "PersonEditPage", { kind: "participant" });
const StaffEdit = pageWith(admin, "PersonEditPage", { kind: "staff" });
const ReportsPage = page(admin, "ReportsPage");
const ViewAsPage = page(admin, "ViewAsPage");
const AuditPage = page(admin, "AuditPage");
const SettingsPage = page(admin, "SettingsPage");
const CloseCampPage = page(admin, "CloseCampPage");
const AdminSchedule = pageWith(shared, "SchedulePage", { admin: true });
const AdminPresence = pageWith(shared, "PresencePage", { admin: true });
const AdminDirectory = pageWith(shared, "DirectoryPage", { admin: true });
const AdminMain = pageWith(shared, "SchedulePage", { admin: true, manage: true });
const AdminSpecial = pageWith(shared, "SpecialManagePage", { admin: true });
const AdminSpecialForm = pageWith(shared, "SpecialFormPage", { admin: true });

// Admin desktop (≥1024px): list on the left, selected item / default pane on the right. Mobile shows one page.
function EvidenceRoute() {
  const { id } = useParams();
  return <Split list={<EvidenceQueuePage />} detail={id ? <EvidenceReviewPage /> : undefined} closeTo="/admin/evidence" />;
}
function FacultyRoute() {
  const { participantId } = useParams();
  return <Split list={<FacultyPage />} detail={participantId ? <FacultyEditPage /> : undefined} closeTo="/admin/faculty" />;
}
function PeopleRoute() {
  const { id } = useParams();
  return <Split list={<PeoplePage />} detail={id ? <GroupDetailPage key={id} /> : undefined} closeTo="/admin/people" />;
}
function GroupsRoute() {
  const { id } = useParams();
  return <Split list={<AdminGroupsPage />} detail={id ? <GroupDetailPage key={id} /> : undefined} closeTo="/admin/groups" />;
}
function AccountsRoute() {
  const { userId } = useParams();
  return <Split list={<AccountsPage />} detail={userId ? <AccountEditPage /> : undefined} closeTo="/admin/accounts" />;
}
function DirectoryRoute({ staffView = false }: { staffView?: boolean }) {
  const term = useState("");
  const { search } = useLocation();
  const { kind, id } = useParams();
  const detail = id ? (kind === "staff" ? <StaffDetailPage /> : <ParticipantDetailPage />) : undefined;
  return <RosterSearch.Provider value={term}><Split list={staffView ? <StaffDirectory /> : <AdminDirectory />} detail={detail} closeTo={(staffView ? "/staff/directory" : "/admin/directory") + search} /></RosterSearch.Provider>;
}
const AnnouncementsRoute = ({ compose }: { compose?: boolean }) => <Split list={<AnnouncementsPage />} detail={compose ? <AnnouncementFormPage /> : undefined} closeTo="/admin/announcements" />;

export default function App() {
  return (
    <AuthGate>
      <LinkGuard>
        <Suspense fallback={<LoadingState label="กำลังเปิดหน้า…" />}>
          <Routes>
            <Route index element={<RoleHome />} />
            <Route element={<Shell />}><Route path="map" element={<CampMapPage />} /></Route>
            <Route path="link" element={<LinkPage />} />

            {/* ลูกค่าย */}
            <Route element={<RoleGuard allow={["participant"]}><Shell /></RoleGuard>}>
              <Route path="home" element={<HomePage />} />
              <Route path="special" element={<FeatureGuard feature="specialActivities"><SpecialPage /></FeatureGuard>} />
              <Route path="special/:id/submit" element={<FeatureGuard feature="specialActivities"><SubmitEvidencePage /></FeatureGuard>} />
              <Route path="scoreboard" element={<ScoreboardPage />} />
              <Route path="group" element={<GroupPage />} />
              <Route path="group/friends/:userId" element={<FeatureGuard feature="friendProfiles"><FriendPage /></FeatureGuard>} />
              <Route path="me" element={<MePage />} />
              <Route path="emergency" element={<FeatureGuard feature="emergencyButton"><EmergencyPage /></FeatureGuard>} />
            </Route>

            {/* พี่กลุ่ม + พี่กิจกรรม */}
            <Route path="staff" element={<RoleGuard allow={["mentor", "activity", "staff"]}><Shell /></RoleGuard>}>
              <Route index element={<StaffHomePage />} />
              <Route path="schedule" element={<StaffSchedule />} />
              <Route path="my-group/:id?" element={<GroupOnly />} />
              <Route path="my-group/staff/:id" element={<GroupOnly staffDetail />} />
              <Route path="scoreboard" element={<RoleGuard allow={["mentor", "activity"]}><ScoreboardPage /></RoleGuard>} />
              <Route path="participants/:id" element={<ParticipantDetailPage />} />
              <Route path="staff/:id" element={<StaffDetailPage />} />
              <Route path="status" element={<StaffPresence />} />
              <Route path="directory/:kind?/:id?" element={<DirectoryRoute staffView />} />
              <Route path="me" element={<StaffMePage />} />
              <Route path="special" element={<RoleGuard allow={["activity"]}><StaffSpecial /></RoleGuard>} />
              <Route path="evidence" element={<RoleGuard allow={["activity"]}><EvidenceQueuePage /></RoleGuard>} />
              <Route path="evidence/:id" element={<RoleGuard allow={["activity"]}><EvidenceReviewPage /></RoleGuard>} />
              <Route path="special/new" element={<RoleGuard allow={["activity"]}><StaffSpecialForm /></RoleGuard>} />
              <Route path="special/:id/edit" element={<RoleGuard allow={["activity"]}><StaffSpecialForm /></RoleGuard>} />
            </Route>

            {/* Admin */}
            <Route path="admin" element={<RoleGuard allow={["admin"]}><Shell /></RoleGuard>}>
              <Route index element={<AdminHomePage />} />
              <Route path="schedule" element={<AdminSchedule />} />
              <Route path="groups/:id?" element={<GroupsRoute />} />
              <Route path="link-requests" element={<StaffRequestsPage />} />
              <Route path="line" element={<LineStatusPage />} />
              <Route path="manage" element={<ManagePage />} />
              <Route path="evidence/:id?" element={<EvidenceRoute />} />
              <Route path="checkin" element={<CheckinPage />} />
              <Route path="status" element={<AdminPresence />} />
              <Route path="scores" element={<Navigate to="/admin/scores/new" replace />} />
              <Route path="scores/new" element={<ScoreGivePage />} />
              <Route path="scores/history" element={<ScoreHistoryPage />} />
              <Route path="scores/adjust" element={<ScoreAdjustPage />} />
              <Route path="faculty/:participantId?" element={<FacultyRoute />} />
              <Route path="activities" element={<AdminMain />} />
              <Route path="activities/special" element={<AdminSpecial />} />
              <Route path="activities/special/new" element={<AdminSpecialForm />} />
              <Route path="activities/special/:id" element={<AdminSpecialForm />} />
              <Route path="activities/main/new" element={<MainActivityFormPage />} />
              <Route path="activities/main/:id" element={<MainActivityFormPage />} />
              <Route path="announcements" element={<AnnouncementsRoute />} />
              <Route path="announcements/new" element={<AnnouncementsRoute compose />} />
              <Route path="people/:id?" element={<PeopleRoute />} />
              <Route path="import" element={<Split list={<PeoplePage />} detail={<ImportPage />} closeTo="/admin/people" />} />
              <Route path="accounts/:userId?" element={<AccountsRoute />} />
              <Route path="directory/:kind?/:id?" element={<DirectoryRoute />} />
              <Route path="participants/:id/edit" element={<ParticipantEdit />} />
              <Route path="staff/:id/edit" element={<StaffEdit />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="view-as" element={<ViewAsPage />} />
              <Route path="audit" element={<AuditPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="close" element={<CloseCampPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </LinkGuard>
    </AuthGate>
  );
}
