/**
 * Payment Success Page
 *
 * Shown after a successful PayU payment redirect.
 * Displays transaction details and redirects to the recharges page.
 */

import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { FiCheckCircle, FiArrowRight, FiLoader } from 'react-icons/fi';
import { payuApi } from '../api/payu.api';

export default function PaymentSuccess() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [paymentStatus, setPaymentStatus] = useState(null);
  const [error, setError] = useState(null);

  const txnid = searchParams.get('txnid') || '';
  const rechargeId = searchParams.get('rechargeId') || '';

  useEffect(() => {
    if (!txnid) {
      setError('No transaction ID found');
      setLoading(false);
      return;
    }

    // Verify payment status from backend
    const verifyPayment = async () => {
      try {
        const response = await payuApi.getPaymentStatus(txnid);
        setPaymentStatus(response.data);
      } catch (err) {
        console.error('Failed to verify payment status:', err);
        setError('Could not verify payment status. Your payment may still be processing.');
      } finally {
        setLoading(false);
      }
    };

    verifyPayment();
  }, [txnid]);

  // Auto-redirect after 10 seconds
  useEffect(() => {
    if (!loading) {
      const timer = setTimeout(() => {
        navigate('/app/recharges');
      }, 10000);
      return () => clearTimeout(timer);
    }
  }, [loading, navigate]);

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#f0fdf4',
      padding: '20px',
    }}>
      <div style={{
        backgroundColor: '#fff',
        borderRadius: '16px',
        boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
        padding: '40px',
        maxWidth: '480px',
        width: '100%',
        textAlign: 'center',
      }}>
        {loading ? (
          <>
            <FiLoader style={{ fontSize: '48px', color: '#10b981', animation: 'spin 1s linear infinite' }} />
            <h2 style={{ marginTop: '16px', color: '#1f2937' }}>Verifying Payment...</h2>
            <p style={{ color: '#6b7280' }}>Please wait while we confirm your transaction.</p>
          </>
        ) : error ? (
          <>
            <FiCheckCircle style={{ fontSize: '64px', color: '#f59e0b' }} />
            <h2 style={{ marginTop: '16px', color: '#1f2937' }}>Payment Received</h2>
            <p style={{ color: '#6b7280', marginTop: '8px' }}>{error}</p>
            <p style={{ color: '#9ca3af', fontSize: '14px', marginTop: '8px' }}>
              Transaction ID: {txnid}
            </p>
          </>
        ) : (
          <>
            <FiCheckCircle style={{ fontSize: '64px', color: '#10b981' }} />
            <h2 style={{ marginTop: '16px', color: '#166534' }}>Payment Successful!</h2>
            <p style={{ color: '#6b7280', marginTop: '8px' }}>
              Your SIM recharge has been completed successfully.
            </p>
            <div style={{
              backgroundColor: '#f0fdf4',
              border: '1px solid #bbf7d0',
              borderRadius: '8px',
              padding: '16px',
              marginTop: '16px',
              textAlign: 'left',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ color: '#6b7280' }}>Amount</span>
                <span style={{ fontWeight: '600', color: '#1f2937' }}>₹{paymentStatus?.amount || '—'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ color: '#6b7280' }}>Transaction ID</span>
                <span style={{ fontWeight: '500', color: '#1f2937', fontFamily: 'monospace' }}>{txnid}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#6b7280' }}>Status</span>
                <span style={{
                  backgroundColor: '#dcfce7',
                  color: '#166534',
                  padding: '2px 8px',
                  borderRadius: '4px',
                  fontSize: '13px',
                  fontWeight: '500',
                }}>Completed</span>
              </div>
            </div>
          </>
        )}

        <button
          onClick={() => navigate('/app/recharges')}
          style={{
            marginTop: '24px',
            backgroundColor: '#10b981',
            color: '#fff',
            border: 'none',
            borderRadius: '8px',
            padding: '12px 24px',
            fontSize: '15px',
            fontWeight: '600',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            width: '100%',
          }}
        >
          View Recharges <FiArrowRight />
        </button>

        <p style={{ color: '#9ca3af', fontSize: '12px', marginTop: '16px' }}>
          Auto-redirecting in 10 seconds...
        </p>
      </div>

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}