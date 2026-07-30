/**
 * Payment Failure Page
 *
 * Shown after a failed PayU payment redirect.
 * Displays error details and offers a "Try Again" button.
 */

import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { FiXCircle, FiRefreshCw, FiArrowRight } from 'react-icons/fi';
import { payuApi } from '../api/payu.api';

export default function PaymentFailure() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [paymentStatus, setPaymentStatus] = useState(null);

  const txnid = searchParams.get('txnid') || '';
  const status = searchParams.get('status') || '';
  const errorMsg = searchParams.get('error') || 'Payment failed';
  const isCancelled = status === 'cancelled';

  useEffect(() => {
    if (!txnid) {
      setLoading(false);
      return;
    }

    // Check payment status from backend
    const checkStatus = async () => {
      try {
        const response = await payuApi.getPaymentStatus(txnid);
        setPaymentStatus(response.data);
      } catch (err) {
        console.error('Failed to check payment status:', err);
      } finally {
        setLoading(false);
      }
    };

    checkStatus();
  }, [txnid]);

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#fef2f2',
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
        <FiXCircle style={{ fontSize: '64px', color: isCancelled ? '#f59e0b' : '#ef4444' }} />
        <h2 style={{ marginTop: '16px', color: isCancelled ? '#92400e' : '#991b1b' }}>
          {isCancelled ? 'Payment Cancelled' : 'Payment Failed'}
        </h2>
        <p style={{ color: '#6b7280', marginTop: '8px' }}>
          {isCancelled
            ? 'You cancelled the payment. No amount was charged.'
            : 'Your payment could not be processed. Please try again.'}
        </p>

        <div style={{
          backgroundColor: '#fef2f2',
          border: '1px solid #fecaca',
          borderRadius: '8px',
          padding: '16px',
          marginTop: '16px',
          textAlign: 'left',
        }}>
          {txnid && (
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
              <span style={{ color: '#6b7280' }}>Transaction ID</span>
              <span style={{ fontWeight: '500', color: '#1f2937', fontFamily: 'monospace' }}>{txnid}</span>
            </div>
          )}
          {paymentStatus?.amount && (
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
              <span style={{ color: '#6b7280' }}>Amount</span>
              <span style={{ fontWeight: '600', color: '#1f2937' }}>₹{paymentStatus.amount}</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: '#6b7280' }}>Error</span>
            <span style={{ color: '#dc2626', fontSize: '13px', maxWidth: '60%', textAlign: 'right' }}>
              {errorMsg}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
          <button
            onClick={() => navigate('/app/recharges')}
            style={{
              flex: 1,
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
            }}
          >
            <FiRefreshCw /> Try Again
          </button>

          <button
            onClick={() => navigate('/app/dashboard')}
            style={{
              flex: 1,
              backgroundColor: '#fff',
              color: '#6b7280',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              padding: '12px 24px',
              fontSize: '15px',
              fontWeight: '500',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
            }}
          >
            Dashboard <FiArrowRight />
          </button>
        </div>

        <p style={{ color: '#9ca3af', fontSize: '12px', marginTop: '16px' }}>
          {isCancelled
            ? 'You can try again anytime.'
            : 'If the amount was debited, it will be refunded within 5-7 business days.'}
        </p>
      </div>
    </div>
  );
}