import { BrowserRouter as Router, Routes, Route, Navigate} from 'react-router-dom';
import ProtectedRoute from './securitymiddlewares/ProtectedRoute'; //for main site only

import Parenting_guide from "./pages/Parenting_guide";
import SignupNgo from './pages/SignupNgo';
import Home from "./pages/Home";
import SignUpAdopter from "./pages/SignUpAdopter";
import Adopter_Home from "./pages/Adopter_Home";
import NgoDetails from "./pages/NgoDetails";
import About from './pages/About';
import Help from './pages/Help';
import FormReviewPage from './pages/FormReviewPage';
import AdoptiveGuidelines from './pages/AdoptiveGuidelines';
import VerificationPage from './pages/VerificationPage';
import AdopterAckForm from './pages/AdopterAckForm';
import NGoAckForm from './pages/NgoAckForm';
import Ngo_Home from './pages/Ngo_Home';
import AdopterProfile from './pages/AdopterProfile';
import EditAdopterProfile from './pages/Adopter_EditProfile';
import InsertChildren from './pages/InsertChildren';
import ViewChildren from './pages/ViewChildren';
import ViewChildDetails from './pages/ViewChildDetails';
import NgoProfile from './pages/NgoProfile';
import EditNgoProfile from './pages/Ngo_EditProfile';
import MeetingHistory from './pages/meetingHistory';
import PendingRequests_NGO from './pages/PendingRequests_NGO';
import PendingRequestDetails_NGO from './pages/PendingRequestDetails_NGO';
import Meeting_Status_NGO from './pages/Meeting_Status_NGO';
import ViewMeeting from './pages/ViewMeeting';
import Meeting_Status_Details from './pages/Meeting_Status_Details';
import Adopter_History from './pages/Adopter_History';
import Adopter_History_Details from './pages/Adopter_History_Details';
import AdoptionConfirmationPage from './pages/AdoptionConfirmationPage';
import AdoptionHistory_NGO from './pages/AdoptionHistory_NGO';
import AdoptionHistoryDetails_NGO from './pages/AdoptionHistoryDetails_NGO';

import Admin_Login from './admin_pages/Admin_Login';
import Admin_Home from './admin_pages/Admin_Home';
import ViewNGOS from './admin_pages/ViewNGOs';
import ManageChildren from './admin_pages/ManageChildren';
import ManageAdopters from './admin_pages/ManageAdopters';
import AdopterDetails from './admin_pages/AdopterDetails';
import NGODetails from './admin_pages/NGODetails';
import ChildrenDetails from './admin_pages/ChildrenDetails';
import Adopter_Approval from './admin_pages/Adopter_Approval';
import Adopter_Approval_details from './admin_pages/Adopter_Approval_details';
import NGO_Approval from './admin_pages/NGO_Approval';
import NGO_Approval_details from './admin_pages/NGO_Approval_details';
import AdoptionRequests_Admin from './admin_pages/AdoptionRequests_Admin';
import AdoptionRequestDetails_Admin from './admin_pages/AdoptionRequestDetails_Admin';
import Admin_Profile from './admin_pages/Admin_Profile';

const ADMIN_ONLY = process.env.REACT_APP_ADMIN_ONLY === "true";

function App() {
  return (
    <Router>
      <Routes>
       {!ADMIN_ONLY && ( <>
          <Route path="/" element={<Home />} />
          <Route path="/about-Forever-Found" element={<About />} />
          <Route path="/help-Forever-Found" element={<Help />} />

          <Route path="/adopter-SignUp" element={<SignUpAdopter />} />
          <Route path ="/ngo-signup" element={<SignupNgo/>}/>

          <Route path="/review-signup-form" element={<FormReviewPage />} />
          <Route path="/review-signup-form/verify/:userType/:id" element={<VerificationPage />} />
          <Route path="/review-signup-form/ngo-acknowledgement" element={<NGoAckForm/>}></Route>
          <Route path="/review-signup-form/adopter-acknowledgement" element={<AdopterAckForm/>}></Route>
          <Route path="/adoptive-guidelines" element={<AdoptiveGuidelines/>}/>
          
          {/* NGO PROTECTED ROUTES */}
          <Route path="/ngo-home/:id" element={<ProtectedRoute allowedRole="NGO"><Ngo_Home /></ProtectedRoute>} />
          <Route path="/ngo-home/:id/insert-child" element={<ProtectedRoute allowedRole="NGO"><InsertChildren /></ProtectedRoute>} />
          <Route path="/ngo-home/:id/view-children" element={<ProtectedRoute allowedRole="NGO"><ViewChildren /></ProtectedRoute>} />
          <Route path="/ngo-home/:id/child-details/:childId" element={<ProtectedRoute allowedRole="NGO"><ViewChildDetails /></ProtectedRoute>} />
          <Route path="/ngo-home/:id/profile" element={<ProtectedRoute allowedRole="NGO"><NgoProfile /></ProtectedRoute>} />
          <Route path="/ngo-home/:id/profile/edit" element={<ProtectedRoute allowedRole="NGO"><EditNgoProfile /></ProtectedRoute>} />
          <Route path="/ngo-home/:id/adoption-request/:childId" element={<ProtectedRoute allowedRole="NGO"><AdoptionConfirmationPage /></ProtectedRoute>} />
          <Route path="/ngo-home/:id/adoptions" element={<ProtectedRoute allowedRole="NGO"><AdoptionHistory_NGO /></ProtectedRoute>} />
          <Route path="/ngo-home/:id/adoption-history-details/:requestId" element={<ProtectedRoute allowedRole="NGO"><AdoptionHistoryDetails_NGO /></ProtectedRoute>} />
          <Route path="/ngo-home/:id/pending-requests" element={<ProtectedRoute allowedRole="NGO"><PendingRequests_NGO /></ProtectedRoute>} />
          <Route path="/ngo-home/:id/pending-requests/:meetingId" element={<ProtectedRoute allowedRole="NGO"><PendingRequestDetails_NGO /></ProtectedRoute>} />
          <Route path="/ngo-home/:id/meeting-status" element={<ProtectedRoute allowedRole="NGO"><Meeting_Status_NGO /></ProtectedRoute>} />
          <Route path="/ngo-home/:id/meeting-status-details/:meetingId" element={<ProtectedRoute allowedRole="NGO"><Meeting_Status_Details /></ProtectedRoute>} />

          {/* ADOPTER PROTECTED ROUTES */}
          <Route path="/adopter-home/:id" element={<ProtectedRoute allowedRole="ADOPTER"><Adopter_Home /></ProtectedRoute>} />
          <Route path="/adopter-home/:id/details" element={<ProtectedRoute allowedRole="ADOPTER"><NgoDetails /></ProtectedRoute>} />
          <Route path="/adopter-home/:id/parenting-guide" element={<ProtectedRoute allowedRole="ADOPTER"><Parenting_guide /></ProtectedRoute>} />
          <Route path="/adopter-home/:id/profile" element={<ProtectedRoute allowedRole="ADOPTER"><AdopterProfile /></ProtectedRoute>} />
          <Route path="/adopter-home/:id/profile/edit" element={<ProtectedRoute allowedRole="ADOPTER"><EditAdopterProfile /></ProtectedRoute>} />
          <Route path="/adopter/:adopterId/meetings/:meetingId" element={<ProtectedRoute allowedRole="ADOPTER"><ViewMeeting /></ProtectedRoute>} />
          <Route path="/adopter/:adopterId/meetings" element={<ProtectedRoute allowedRole="ADOPTER"><MeetingHistory /></ProtectedRoute>} />
          <Route path="/adopter/:adopterId/adoption-history" element={<ProtectedRoute allowedRole="ADOPTER"><Adopter_History /></ProtectedRoute>} />
          <Route path="/adopter/:adopterId/adoption-history/:childId" element={<ProtectedRoute allowedRole="ADOPTER"><Adopter_History_Details /></ProtectedRoute>} />
       </>
      )}
      {/* ADMIN ROUTES */}
      <Route path="/admin/login" element={<Admin_Login/>}></Route>
      <Route path="/admin/home" element={<Admin_Home/>}></Route>

      <Route path="/admin/adopter-approval" element={<Adopter_Approval/>}></Route>
      <Route path="/admin/adopter-approval/:id" element={<Adopter_Approval_details/>}></Route>

      <Route path="/admin/ngo-approval" element={<NGO_Approval/>}></Route>
      <Route path="/admin/ngo-approval/:id" element={<NGO_Approval_details/>}></Route>

      <Route path="/admin/view-ngos" element={<ViewNGOS/>}></Route>
      <Route path="/admin/ngos/:id" element={<NGODetails/>}></Route>

      <Route path="/admin/manage-children" element={<ManageChildren/>}></Route>
      <Route path="/admin/children/:id" element={<ChildrenDetails/>}></Route>

      <Route path="/admin/manage-adopters" element={<ManageAdopters/>}></Route>
      <Route path="/admin/adopters/:id" element={<AdopterDetails/>}></Route>

      <Route path="/admin/adoption-requests" element={<AdoptionRequests_Admin/>}></Route>
      <Route path="/admin/adoption-requests/:requestId" element={<AdoptionRequestDetails_Admin/>}></Route>
      
      <Route path="/admin/profile" element={<Admin_Profile />} />
      {ADMIN_ONLY && (
        <Route path="*" element={<Navigate to="/admin/login" replace />} />
      )}
      </Routes>
    </Router>  
  );
}

export default App;