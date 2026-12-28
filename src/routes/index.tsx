import ProtectedRoute from '@/components/shared/ProtectedRoute';
import ForgotPassword from '@/pages/auth/forget-password';
import SignUpPage from '@/pages/auth/sign-up';

import { Children, Suspense, lazy } from 'react';
import { Navigate, Outlet, useRoutes } from 'react-router-dom';
import Otp from '@/pages/auth/otp';
import AdminLayout from '@/components/layout/admin-layout';
import ErrorPage from '@/pages/ErrorPage/';
import NewPassword from '@/pages/auth/NewPassword';
import HrPage from '@/pages/Hr';
import Vacancy from '@/pages/company/Vacancy';
import Profile from '@/pages/Hr/Profile';
import Holiday from '@/pages/Hr/Holidays';
import MyStaff from '@/pages/Hr/MyStaff';
import Employee from '@/pages/company/Employee';
import FormerEmployee from '@/pages/company/Employee/formerEmployee';
import Attendance from '@/pages/Hr/Attendance';
import PayRoll from '@/pages/company/Payroll';
import Recruitment from '@/pages/company/Recruitment';
import Settings from '@/pages/Hr/Settings';
import HrLayout from '@/components/layout/hr-layout';
import Department from '@/pages/company/Department';
import PresetTask from '@/pages/company/PresetTask';
import ManageEmployee from '@/pages/company/PresetTask/manageEmployee';
import CompanyDailyWorkFlow from '@/pages/company/dailyWorkFlow';
import CompanyDailyWorkFlowDetails from '@/pages/company/dailyWorkFlow/details';
import CompanyDailyWorkFlowCreate from '@/pages/company/dailyWorkFlow/create';
import AuditTypePage from '@/pages/company/auditTypePage';
import Shift from '@/pages/company/Shift';
import Designation from '@/pages/company/Designation';
import CompanyDetails from '@/pages/company/Company-Details';
import EmailSetup from '@/pages/company/Email-Setup';
import CreateVacancy from '@/pages/company/Vacancy/CreateVacancy';
import EditVacancy from '@/pages/company/Vacancy/EditVacancy';
import AddApplicant from '@/pages/company/Vacancy/AddApplicant';
import ViewApplicant from '@/pages/company/Vacancy/ViewApplicants';
import RecruitApplicantForm from '@/pages/company/Recruitment/RecruitApplicantForm';
import AddDesignation from '@/pages/company/Designation/CreateDesignation';
import EditDesignation from '@/pages/company/Designation/EditDesignation';
import EmployeeForm from '@/pages/company/Recruitment/employeeForm';
import EditEmployee from '@/pages/company/Employee/editEmployee';
import CreateShift from '@/pages/company/Shift/CreateShift';
import EditShift from '@/pages/company/Shift/EditShift';
import EmployeeRate from '@/pages/company/Employee/employeeRate';
import AttendanceList from '@/pages/Hr/Attendance/attendaceList';
import AttendanceApprovalPage from '@/pages/Hr/Attendance/Attendance-Approve';
import AttendanceApproveList from '@/pages/Hr/Attendance/Attendance-Approve/attendance-list';
import ApplicantDetailPage from '@/pages/company/Vacancy/viewApplicant';
import LeaveApprovalPage from '@/pages/Hr/LeaveApproval';

import RightToWorkExpiryPage from '@/pages/Hr/Dashboard/components/rightToWork';
import PassportExpiryPage from '@/pages/company/ExpiryPage/passportExpiray';
import RtwPage from '@/pages/company/Employee/rightToWorkEmployee';
import RightToWorkStatusPage from '@/pages/Hr/Dashboard/components/rightToWorkStatus';
import BankHolidayPage from '@/pages/company/Bank-Holiday';
import RequestDocumentPage from '@/pages/Hr/Request-Documents';
import AdminDashboardPage from '@/pages/Dashboard/AdminDashboard';
import { CompanyPage } from '@/pages/admin/companyPage';
import CompanyDashboardPage from '@/pages/Dashboard/CompanyDashboard';
import SubscriptionPlanPage from '@/pages/admin/subscriptionPage';
import { CompanyDetailsPage } from '@/pages/admin/companyPage/companyDetails';
import AdminNoticeBoard from '@/pages/admin/noticePage';
import ReportPage from '@/pages/admin/reportPage';
import CompanyTrainingPage from '@/pages/company/TrainingPage';
import CreateTraining from '@/pages/company/TrainingPage/CreateTraining';
import EditTraining from '@/pages/company/TrainingPage/EditTraining';
import CompanyScheduleCheckPage from '@/pages/company/ScheduleCheckPage';
import CompanyNoticeBoard from '@/pages/company/NoticePage';
import DbsExpiryPage from '@/pages/company/ExpiryPage/dbsExpiryPage';
import VisaExpiryPage from '@/pages/company/ExpiryPage/visaExpiryPage';
import RtwExpiryPage from '@/pages/company/ExpiryPage/rtwExpiryPage';
import ImmigrationExpiryPage from '@/pages/company/ExpiryPage/immigrationExpiryPage';
import AppraisalExpiryPage from '@/pages/company/ExpiryPage/appraisalExpiryPage';
import TrainingDetailsPage from '@/pages/company/Employee/employeeTraining/employeeTrainingDetails';
import SpotCheckExpiryPage from '@/pages/company/ExpiryPage/spotCheckExpiryPage';
import SupervisionExpiryPage from '@/pages/company/ExpiryPage/supervisionExpiryPage';
import TrainingExpiryPage from '@/pages/company/ExpiryPage/trainingExpiryPage';
import CompanyBranch from '@/pages/company/companyBranch';
import InductionExpiryPage from '@/pages/company/ExpiryPage/InductionExpiryPage';
import DisciplinaryExpiryPage from '@/pages/company/ExpiryPage/disciplinaryExpiryPage';
import AttendancePage from '@/pages/company/Attendance/AttendanceList';
import AttendanceReport from '@/pages/company/Attendance/Attendance-Report';
import QAExpiryPage from '@/pages/company/ExpiryPage/QAExpiryPage';
import BulkAttendancePage from '@/pages/company/Attendance/csvAttendance';
import ViewPayroll from '@/pages/company/Payroll/view-payroll';
import { ScheduleStatusProvider } from '@/context/scheduleStatusContext';
import EntryAttendance from '@/pages/company/Attendance/entry-attendance';
import EmployeeRequiredDocumentPage from '@/pages/company/ExpiryPage/EmployeeRequiredDocumentPage';
import CompanyRota from '@/pages/company/Rota';
import RotaLayout from '@/components/layout/rota-layout';
import CompanyRotaReport from '@/pages/company/RotaReport';
import StaffDashboardPage from '@/pages/Dashboard/StaffDashboard';
import UpcomingShiftPage from '@/pages/staff/upcoming-shifts';
import StaffNoticeBoard from '@/pages/staff/notice';
import HolidayPage from '@/pages/staff/holiday';
import DailyWorkFlowPage from '@/pages/staff/dailyWorkFlow';
import CompanyLeaveApprovalPage from '@/pages/company/LeaveApproval';
import StaffProfile from '@/pages/staff/profile';
import AttendanceLayout from '@/components/layout/attendance-layout';
import AttendanceAccountPage from '@/pages/company/attendance-account';
import AttendanceScanner from '@/pages/attendance/attendance-dashboard';
import AttendanceDetails from '@/pages/company/Attendance/Attendance-details';
import ServiceUserPage from '@/pages/company/serviceUser';
import VisitorAttendancePage from '@/pages/company/Attendance/VisitorAttendanceList';
import ServiceUserAttendancePage from '@/pages/company/Attendance/ServiceUserAttendanceList';
import SignatureDoc from '@/pages/company/SignatureDoc';
import StaffAttendancePage from '@/pages/staff/attendance';
import CompanyAdminPage from '@/pages/company/companyAdmin';
import UserAccessControl from '@/pages/company/companyAdmin/accessControl';
import ManageHolidayPage from '@/pages/company/ManageHoliday';
import { useSelector } from 'react-redux';
import CompanyDocusignDetailsPage from '@/pages/company/companyDocusignDetails';
import StaffRequestDocumentPage from '@/pages/staff/requestDocument';
import SignatureDocumentDetail from '@/pages/company/SignatureDoc/DetailDocument';
import LeaveReportPage from '@/pages/company/LeaveApproval/LeaveReport';
import LeaveDetailsPage from '@/pages/company/LeaveApproval/LeaveDetails';
import CompanyLeaveCalendarPage from '@/pages/company/leave-calendar';
import CompanyPayRoll from '@/pages/company/Payroll';
import BatchPayrollDetails from '@/pages/company/Payroll/batch-payroll';
import MissingAttendancePage from '@/pages/company/MissingAttendance';
import UnscheduleAttendancePage from '@/pages/company/Attendance/UnscheduleAttendance';
import MissingAttendanceCalendarPage from '@/pages/company/MissingAttendance/MissingShiftCalendar';
import JobBoardPage from '@/pages/company/jobBoard';
import JobBoardDetailsPage from '@/pages/company/jobBoard/jobBoardDetails/JobBoardDetailsPage';
import CleaningLogPage from '@/pages/company/cleaningLog';
import CleaningLogFormPage from '@/pages/company/cleaningLog/CleaningLogFormPage';
import CleaningLogDetailsPage from '@/pages/company/cleaningLog/CleaningLogDetailsPage';
import CleaningAreaPage from '@/pages/company/cleaningLog/areas';
import CleaningReportPage from '@/pages/company/cleaningLog/report';
import CleaningCsvReportPage from '@/pages/company/cleaningLog/csvReport';
import AreaElementsPage from '@/pages/company/cleaningLog/areas/AreaElementsPage';
import StaffCleaningLogPage from '@/pages/staff/cleaningLog';
import StaffCleaningReportPage from '@/pages/staff/cleaningLog/reportPage';
import KitchenLogPage from '@/pages/company/kitchenLog/logList';
import KitchenLogFormPage from '@/pages/company/kitchenLog/createLog';
import KitchenLogDetailsPage from '@/pages/company/kitchenLog/logDetails';
import KitchenReportPage from '@/pages/company/kitchenLog/report';
import KitchenCsvReportPage from '@/pages/company/kitchenLog/csvReport';
import StaffKitchenLogPage from '@/pages/staff/kitchenLog';
import OfficeMeetingPage from '@/pages/company/officeMeeting';
import MeetingDetailsPage from '@/pages/company/officeMeeting/meetingDetails/MeetingDetailsPage';
import StaffMeetingPage from '@/pages/staff/Meeting';
import StaffMeetingDetailsPage from '@/pages/staff/Meeting/meetingDetails/MeetingDetailsPage';
import CompanyPolicyPage from '@/pages/company/companyPolicy';
import PolicyDetails from '@/pages/company/companyPolicy/policyDetails';
import HealthAndSafetyPage from '@/pages/company/healthAndSafety';
import HealthAndSafetyDetails from '@/pages/company/healthAndSafety/healthAndSafetyDetails';
import CompanyPlannedRota from '@/pages/company/planned-Rota';
import CompanyPlannedVsActualRotaReport from '@/pages/company/plannedVsActualRotaReport';
import ServiceUserDetailsPage from '@/pages/company/serviceUser/serviceUserDetails';
import CompanyAuditPage from '@/pages/company/auditPage';
import CreateAuditPage from '@/pages/company/auditPage/create';
import ViewAuditPage from '@/pages/company/auditPage/view';
import EmployeeMatrixPage from '@/pages/company/EmployeeMatrix';
import CompanyPayslipDocPage from '@/pages/company/payslipDoc';

const SignInPage = lazy(() => import('@/pages/auth/signin'));

// ----------------------------------------------------------------------

const RoleGuard = ({
  allowedRoles,
  children
}: {
  allowedRoles: string[];
  children: React.ReactNode;
}) => {
  // Replace 'any' with 'RootState' if you have your store typed
  const user = useSelector((state: any) => state.auth?.user) || null;
  const role = user?.role;

  if (!role || !allowedRoles.includes(role)) {
    return <Navigate to="/404" replace />;
  }

  return <>{children}</>;
};

export default function AppRouter() {
  const adminRoutes = [
    {
      path: '/admin',
      element: (
        <ProtectedRoute>
          <RoleGuard allowedRoles={['admin']}>
            <ScheduleStatusProvider>
              <HrLayout />
            </ScheduleStatusProvider>
          </RoleGuard>
        </ProtectedRoute>
      ),
      children: [
        {
          index: true,
          element: (
            <Suspense>
              <AdminDashboardPage />
            </Suspense>
          )
        },
        { path: 'company', element: <CompanyPage /> },
        { path: 'company/:id', element: <CompanyDetailsPage /> },
        { path: 'subscription-plan', element: <SubscriptionPlanPage /> },
        { path: 'notice', element: <AdminNoticeBoard /> },
        { path: 'report', element: <ReportPage /> }
      ]
    }
  ];

  const leaveRoutes = [
    {
      path: '/company/:id/leave-approval/leave-calendar',
      element: (
        <ProtectedRoute>
          <RoleGuard allowedRoles={['admin', 'company', 'companyAdmin']}>
            <ScheduleStatusProvider>
              <RotaLayout />
            </ScheduleStatusProvider>
          </RoleGuard>
        </ProtectedRoute>
      ),
      children: [
        {
          index: true,
          element: (
            <Suspense>
              <CompanyLeaveCalendarPage />
            </Suspense>
          )
        }
      ]
    }
  ];

  const companyRoutes = [
    {
      path: '/company/:id',
      element: (
        <ProtectedRoute>
          <RoleGuard allowedRoles={['admin', 'company', 'companyAdmin']}>
            <ScheduleStatusProvider>
              <HrLayout />
            </ScheduleStatusProvider>
          </RoleGuard>
        </ProtectedRoute>
      ),
      children: [
        {
          index: true,
          element: (
            <Suspense>
              <CompanyDashboardPage />
            </Suspense>
          )
        },

        { path: 'expiry/passport', element: <PassportExpiryPage /> },
        { path: 'expiry/dbs', element: <DbsExpiryPage /> },
        { path: 'expiry/visa', element: <VisaExpiryPage /> },
        { path: 'expiry/appraisal', element: <AppraisalExpiryPage /> },
        { path: 'expiry/immigration', element: <ImmigrationExpiryPage /> },
        { path: 'expiry/spot-check', element: <SpotCheckExpiryPage /> },
        { path: 'expiry/supervision', element: <SupervisionExpiryPage /> },
        { path: 'expiry/training', element: <TrainingExpiryPage /> },
        { path: 'expiry/induction', element: <InductionExpiryPage /> },
        { path: 'expiry/disciplinary', element: <DisciplinaryExpiryPage /> },
        { path: 'expiry/qa', element: <QAExpiryPage /> },
        {
          path: 'expiry/rtw',
          element: <RtwExpiryPage />
        },
        {
          path: 'required-employee-documents',
          element: <EmployeeRequiredDocumentPage />
        },

        { path: 'company-branch', element: <CompanyBranch /> },
        { path: 'profile', element: <Profile /> },
        { path: 'holiday', element: <Holiday /> },
        { path: 'my-staff', element: <MyStaff /> },

        { path: 'employee', element: <Employee /> },
        { path: 'employee/former', element: <FormerEmployee /> },
        { path: 'employee/:eid', element: <EditEmployee /> },
        {
          path: 'employee/:eid/training-details/:tid',
          element: <TrainingDetailsPage />
        },
        { path: 'employee/:eid/employee-rate', element: <EmployeeRate /> },
        { path: 'employee/:eid/rtw', element: <RtwPage /> },

        { path: 'department', element: <Department /> },
        { path: 'preset-task', element: <PresetTask /> },
        {
          path: 'preset-task/manage-employee',
          element: <ManageEmployee />
        },
        { path: 'employee-daily-work-flow', element: <CompanyDailyWorkFlow /> },
        {
          path: 'employee-daily-work-flow/create',
          element: <CompanyDailyWorkFlowCreate />
        },
        {
          path: 'employee-daily-work-flow/:wid',
          element: <CompanyDailyWorkFlowDetails />
        },
        { path: 'audit-type', element: <AuditTypePage /> },

        { path: 'rota', element: <CompanyRota /> },
        { path: 'shift', element: <Shift /> },
        { path: 'shift/create-shift', element: <CreateShift /> },
        { path: 'shift/edit-shift/:sid', element: <EditShift /> },

        { path: 'designation', element: <Designation /> },
        { path: 'designation/create', element: <AddDesignation /> },
        { path: 'designation/edit/:did', element: <EditDesignation /> },

        { path: 'training', element: <CompanyTrainingPage /> },
        { path: 'create-training', element: <CreateTraining /> },
        { path: 'edit-training/:tid', element: <EditTraining /> },

        { path: 'attendance', element: <AttendancePage /> },
        { path: 'attendance/:aid', element: <AttendanceDetails /> },
        { path: 'attendance-list', element: <AttendanceList /> },
        { path: 'visitor-attendance', element: <VisitorAttendancePage /> },
        {
          path: 'serviceuser-attendance',
          element: <ServiceUserAttendancePage />
        },
        { path: 'csv-attendance', element: <BulkAttendancePage /> },
        { path: 'attendance-entry', element: <EntryAttendance /> },

        { path: 'attendance-approve', element: <AttendanceApprovalPage /> },
        {
          path: 'attendance-approve/attendance-list',
          element: <AttendanceApproveList />
        },

        // { path: 'staff-attendance', element: <StaffAttendancePage /> },
        { path: 'attendance-report', element: <AttendanceReport /> },

        { path: 'payslip-document', element: <CompanyPayslipDocPage /> },
        { path: 'payroll', element: <CompanyPayRoll /> },
        { path: 'payroll/batch-details', element: <BatchPayrollDetails /> },
        { path: 'payroll/:pid', element: <ViewPayroll /> },

        { path: 'leave-approve', element: <LeaveApprovalPage /> },

        { path: 'notice', element: <CompanyNoticeBoard /> },

        { path: 'vacancy', element: <Vacancy /> },
        { path: 'vacancy/create-vacancy', element: <CreateVacancy /> },
        { path: 'vacancy/edit-vacancy/:vid', element: <EditVacancy /> },

        { path: 'vacancy/add-applicant/:vid', element: <AddApplicant /> },
        { path: 'vacancy/view-applicants/:vid', element: <ViewApplicant /> },
        {
          path: 'vacancy/view-applicant/:aid',
          element: <ApplicantDetailPage />
        },

        {
          path: 'vacancy/recruit-applicant/:aid',
          element: <RecruitApplicantForm />
        },
        {
          path: 'vacancy/recruit-applicant/employee',
          element: <EmployeeForm />
        },

        { path: 'recruitment', element: <Recruitment /> },
        { path: 'candidate-list', element: <Recruitment /> },

        { path: 'settings', element: <Settings /> },
        { path: 'company-details', element: <CompanyDetails /> },

        { path: 'documents', element: <ReportPage /> },
        { path: 'document-request', element: <RequestDocumentPage /> },

        { path: 'email-setup', element: <EmailSetup /> },
        { path: 'bank-holiday', element: <BankHolidayPage /> },
        { path: 'schedule-check', element: <CompanyScheduleCheckPage /> },
        { path: 'employee-matrix', element: <EmployeeMatrixPage /> },
        { path: 'leave-approval', element: <CompanyLeaveApprovalPage /> },
        { path: 'leave-approval/leave-report', element: <LeaveReportPage /> },
        { path: 'leave-approval/:leaveId', element: <LeaveDetailsPage /> },
        { path: 'attendance-account', element: <AttendanceAccountPage /> },
        { path: 'service-user', element: <ServiceUserPage /> },
        { path: 'service-user/:sid', element: <ServiceUserDetailsPage /> },
        { path: 'signature-document', element: <SignatureDoc /> },
        {
          path: 'signature-document/details',
          element: <SignatureDocumentDetail />
        },
        { path: 'company-admin', element: <CompanyAdminPage /> },
        {
          path: 'company-admin/:caid/access-control',
          element: <UserAccessControl />
        },
        { path: 'manage-holiday', element: <ManageHolidayPage /> },
        { path: 'docusign-details', element: <CompanyDocusignDetailsPage /> },
        { path: 'missed-attendance', element: <MissingAttendancePage /> },
        { path: 'unschedule-attendance', element: <UnscheduleAttendancePage /> },
        { path: 'company-meeting', element: <OfficeMeetingPage /> },
        { path: 'company-meeting/:mid', element: <MeetingDetailsPage /> },
        { path: 'company-policy', element: <CompanyPolicyPage /> },
        { path: 'company-policy/:pid', element: <PolicyDetails /> },
        { path: 'health-and-safety', element: <HealthAndSafetyPage /> },
        { path: 'health-and-safety/:hid', element: <HealthAndSafetyDetails /> },
        { path: 'job-board', element: <JobBoardPage /> },
        { path: 'job-board/:jid', element: <JobBoardDetailsPage /> },
        { path: 'cleaning-log', element: <CleaningLogPage /> },
        { path: 'cleaning-log/create', element: <CleaningLogFormPage /> },
        { path: 'cleaning-log/report', element: <CleaningReportPage /> },
        { path: 'cleaning-log/csv-report', element: <CleaningCsvReportPage /> },
        { path: 'cleaning-log/:lid', element: <CleaningLogDetailsPage /> },
        { path: 'cleaning-log/:lid/edit', element: <CleaningLogFormPage /> },
        { path: 'cleaning-log/areas', element: <CleaningAreaPage /> },
        { path: 'cleaning-log/areas/:aid', element: <AreaElementsPage /> },
        { path: 'kitchen-log', element: <KitchenLogPage /> },
        { path: 'kitchen-log/create', element: <KitchenLogFormPage /> },
        { path: 'kitchen-log/report', element: <KitchenReportPage /> },
        { path: 'kitchen-log/csv-report', element: <KitchenCsvReportPage /> },
        { path: 'kitchen-log/:lid', element: <KitchenLogDetailsPage /> },
        { path: 'kitchen-log/:lid/edit', element: <KitchenLogFormPage /> },
      ]
    }
  ];
  const StaffRoutes = [
    {
      path: '/company/:id/staff/:eid',
      element: (
        <ProtectedRoute>
          <RoleGuard allowedRoles={['admin', 'employee']}>
            <ScheduleStatusProvider>
              <HrLayout />
            </ScheduleStatusProvider>
          </RoleGuard>
        </ProtectedRoute>
      ),
      children: [
        {
          index: true,
          element: (
            <Suspense>
              <StaffDashboardPage />
            </Suspense>
          )
        },

        { path: 'upcoming-shifts', element: <UpcomingShiftPage /> },
        { path: 'notice', element: <StaffNoticeBoard /> },
        { path: 'holiday', element: <HolidayPage /> },
        { path: 'daily-work-flow', element: <DailyWorkFlowPage /> },
        { path: 'profile', element: <StaffProfile /> },
        { path: 'attendance', element: <StaffAttendancePage /> },
        { path: 'document-request', element: <StaffRequestDocumentPage /> },
        { path: 'meeting', element: <StaffMeetingPage /> },
        { path: 'meeting/:mid', element: <StaffMeetingDetailsPage /> },
        { path: 'job-board', element: <JobBoardPage /> },
        { path: 'job-board/:jid', element: <JobBoardDetailsPage /> },
        { path: 'cleaning-log', element: <StaffCleaningLogPage /> },
        { path: 'cleaning-log/report', element: <StaffCleaningReportPage /> },
        { path: 'kitchen-log', element: <StaffKitchenLogPage /> }
      ]
    }
  ];
  const rotaRoutes = [
    {
      path: '/company/:id/rota',
      element: (
        <ProtectedRoute>
          <RoleGuard allowedRoles={['admin', 'company', 'companyAdmin']}>
            <ScheduleStatusProvider>
              <RotaLayout />
            </ScheduleStatusProvider>
          </RoleGuard>
        </ProtectedRoute>
      ),
      children: [
        {
          index: true,
          element: (
            <Suspense>
              <CompanyRota />
            </Suspense>
          )
        },
        { path: 'planned-vs-actual', element: <CompanyPlannedVsActualRotaReport /> },
        { path: 'report', element: <CompanyRotaReport /> },
        { path: 'missing-shift', element: <MissingAttendanceCalendarPage /> }
      ]
    }
  ];


  const plannedrotaRoutes = [
    {
      path: '/company/:id/planned-rota',
      element: (
        <ProtectedRoute>
          <RoleGuard allowedRoles={['admin', 'company']}>
            <ScheduleStatusProvider>
              <RotaLayout />
            </ScheduleStatusProvider>
          </RoleGuard>
        </ProtectedRoute>
      ),
      children: [
        {
          index: true,
          element: (
            <Suspense>
              <CompanyPlannedRota />
            </Suspense>
          )
        },
   
      ]
    }
  ];
  const auditRoutes = [
    {
      path: '/company/:id/audit',
      element: (
        <ProtectedRoute>
          <RoleGuard allowedRoles={['admin', 'company']}>
            <ScheduleStatusProvider>
              <HrLayout />
            </ScheduleStatusProvider>
          </RoleGuard>
        </ProtectedRoute>
      ),
      children: [
        {
          index: true,
          element: (
            <Suspense>
              <CompanyAuditPage />
            </Suspense>
          )
        },
        {
          path: 'create',
          element: (
            <Suspense>
              <CreateAuditPage />
            </Suspense>
          )
        },
        {
          path: 'view/:auditId',
          element: (
            <Suspense>
              <ViewAuditPage />
            </Suspense>
          )
        },

      ]
    }
  ];

  
  const attendanceroutes = [
    {
      path: '/company/:id/employee-attendance',
      element: (
        <ProtectedRoute>
          <RoleGuard allowedRoles={['attendance']}>
            <ScheduleStatusProvider>
              <AttendanceLayout />
            </ScheduleStatusProvider>
          </RoleGuard>
        </ProtectedRoute>
      ),
      children: [
        {
          index: true,
          element: (
            <Suspense>
              <AttendanceScanner />
            </Suspense>
          )
        }
      ]
    }
  ];

  const publicRoutes = [
    {
      path: '/',
      element: <SignInPage />,
      index: true
    },
    {
      path: '/signup',
      element: <SignUpPage />,
      index: true
    },
    {
      path: '/forgot-password',
      element: <ForgotPassword />,
      index: true
    },
    {
      path: '/otp',
      element: <Otp />,
      index: true
    },

    {
      path: '/new-password',
      element: <NewPassword />,
      index: true
    },
    {
      path: '/404',
      element: <ErrorPage />
    },
    {
      path: '*',
      element: <Navigate to="/404" replace />
    }
  ];

  const routes = useRoutes([
    ...publicRoutes,
    ...adminRoutes,
    ...companyRoutes,
    ...rotaRoutes,
    ...StaffRoutes,
    ...attendanceroutes,
    ...leaveRoutes,
    ...plannedrotaRoutes,
    ...auditRoutes
  ]);

  return routes;
}
