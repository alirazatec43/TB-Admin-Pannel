import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './component/ProtectedRoute';
import Login from './pages/Login';
import ForgetPassword from './pages/ForgetPassword';
import Dashboard from './pages/Dashboard';
import Users from './pages/Users';
import AgentVerification from './pages/AgentVerification';
import RequestsMonitoring from './pages/RequestsMonitoring';
import ComplaintsDisputes from './pages/ComplaintsDisputes';
import ReportsAnalytics from './pages/ReportsAnalytics';
import Notifications from './pages/Notifications';
import Settings from './pages/Settings';
import WalletManagement from './pages/WalletManagement';
import DepositRequest from './pages/DepositRequest';
import WithdrawalRequests from './pages/WithdrawalRequests';
import RefundRequests from './pages/RefundRequests'; 
import SubscriptionsPage from './pages/SubscriptionsPage'; // 🔥 NAYA: Subscription Page import ki
import Logout from './pages/Logout';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/forget-password" element={<ForgetPassword />} />

        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/users" element={<ProtectedRoute><Users /></ProtectedRoute>} />
        <Route path="/agent-verification" element={<ProtectedRoute><AgentVerification /></ProtectedRoute>} />
        <Route path="/requests-monitoring" element={<ProtectedRoute><RequestsMonitoring /></ProtectedRoute>} />
        <Route path="/complaints" element={<ProtectedRoute><ComplaintsDisputes /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute><ReportsAnalytics /></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
        <Route path="/wallet-management" element={<ProtectedRoute><WalletManagement /></ProtectedRoute>} />
        <Route path="/deposit-requests" element={<ProtectedRoute><DepositRequest /></ProtectedRoute>} />
        <Route path="/withdrawal-requests" element={<ProtectedRoute><WithdrawalRequests /></ProtectedRoute>} />
        <Route path="/refund-requests" element={<ProtectedRoute><RefundRequests /></ProtectedRoute>} />
        
        {/* 🔥 NAYA: Subscription Requests ka Route */}
        <Route path="/subscriptions" element={<ProtectedRoute><SubscriptionsPage /></ProtectedRoute>} /> 
        
        <Route path="/logout" element={<ProtectedRoute><Logout /></ProtectedRoute>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;