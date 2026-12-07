import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar, { Footer } from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Landing from './pages/Landing';
import Jobs from './pages/Jobs';
import JobDetails from './pages/JobDetails';
import Login from './pages/Login';
import Register from './pages/Register';
import Notifications from './pages/Notifications';
import NotFound from './pages/NotFound';
import CandDashboard from './pages/candidate/Dashboard';
import CandProfile from './pages/candidate/Profile';
import Resume from './pages/candidate/Resume';
import MyApplications from './pages/candidate/MyApplications';
import ApplicationDetails from './pages/candidate/ApplicationDetails';
import RecDashboard from './pages/recruiter/Dashboard';
import CompanyProfile from './pages/recruiter/CompanyProfile';
import JobForm from './pages/recruiter/JobForm';
import ManageJobs from './pages/recruiter/ManageJobs';
import Applicants from './pages/recruiter/Applicants';
import ApplicantDetails from './pages/recruiter/ApplicantDetails';
import AdminDashboard from './pages/admin/Dashboard';
import AdminUsers from './pages/admin/Users';
import AdminCompanies from './pages/admin/Companies';
import AdminJobs from './pages/admin/Jobs';

const P = ({ roles, children }) => <ProtectedRoute roles={roles}>{children}</ProtectedRoute>;
const C = ['candidate'], E = ['employer'], A = ['admin'];

export default function App() {
  return (
    <>
      <Navbar />
      <main className="main">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/jobs" element={<Jobs />} />
          <Route path="/jobs/:id" element={<JobDetails />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/notifications" element={<P roles={['candidate', 'employer']}><Notifications /></P>} />

          <Route path="/candidate" element={<P roles={C}><CandDashboard /></P>} />
          <Route path="/candidate/profile" element={<P roles={C}><CandProfile /></P>} />
          <Route path="/candidate/resume" element={<P roles={C}><Resume /></P>} />
          <Route path="/candidate/applications" element={<P roles={C}><MyApplications /></P>} />
          <Route path="/candidate/applications/:id" element={<P roles={C}><ApplicationDetails /></P>} />

          <Route path="/recruiter" element={<P roles={E}><RecDashboard /></P>} />
          <Route path="/recruiter/company" element={<P roles={E}><CompanyProfile /></P>} />
          <Route path="/recruiter/jobs" element={<P roles={E}><ManageJobs /></P>} />
          <Route path="/recruiter/jobs/new" element={<P roles={E}><JobForm /></P>} />
          <Route path="/recruiter/jobs/:id/edit" element={<P roles={E}><JobForm /></P>} />
          <Route path="/recruiter/jobs/:jobId/applicants" element={<P roles={E}><Applicants /></P>} />
          <Route path="/recruiter/applicants/:id" element={<P roles={E}><ApplicantDetails /></P>} />

          <Route path="/admin" element={<P roles={A}><AdminDashboard /></P>} />
          <Route path="/admin/users" element={<P roles={A}><AdminUsers /></P>} />
          <Route path="/admin/companies" element={<P roles={A}><AdminCompanies /></P>} />
          <Route path="/admin/jobs" element={<P roles={A}><AdminJobs /></P>} />

          <Route path="/home" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
    </>
  );
}
