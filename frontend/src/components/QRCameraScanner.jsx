import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';

/**
 * Responsive Camera QR Scanner
 * Compatible with Windows desktop webcams (Chrome, Edge, Firefox)
 * and Android mobile device cameras (via Capacitor WebView / browser).
 */
export default function QRCameraScanner({ onScanSuccess, onClose }) {
  const [error, setError] = useState('');
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const scannerRef = useRef(null);
  const regionId = 'qr-camera-stream-view';

  useEffect(() => {
    let html5QrCode = null;

    const startScanner = async () => {
      try {
        setError('');
        setPermissionDenied(false);

        html5QrCode = new Html5Qrcode(regionId);
        scannerRef.current = html5QrCode;

        const config = {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1.0,
        };

        // Prefer back camera on mobile devices
        await html5QrCode.start(
          { facingMode: 'environment' },
          config,
          (decodedText) => {
            // Stop scanning once code is detected
            html5QrCode
              .stop()
              .then(() => {
                onScanSuccess(decodedText);
              })
              .catch(() => {
                onScanSuccess(decodedText);
              });
          },
          () => {
            // Frame read (non-detection), ignore
          }
        );

        setIsScanning(true);
      } catch (err) {
        console.error('Camera QR scanner init error:', err);
        const errMsg = (err?.message || err || '').toString().toLowerCase();

        if (
          errMsg.includes('permission') ||
          errMsg.includes('notallowed') ||
          errMsg.includes('denied')
        ) {
          setPermissionDenied(true);
          setError(
            'Camera access was denied. Please grant camera permission in your device/browser settings to scan QR codes, or enter the code manually.'
          );
        } else if (errMsg.includes('notfound') || errMsg.includes('no camera')) {
          setError('No available camera was detected on this device. Please enter the verification code manually.');
        } else {
          setError('Unable to access camera. Please enter the verification code manually or try again.');
        }
        setIsScanning(false);
      }
    };

    startScanner();

    return () => {
      if (scannerRef.current) {
        try {
          if (scannerRef.current.isScanning) {
            scannerRef.current.stop().catch(() => {});
          }
          scannerRef.current.clear();
        } catch (_) {}
      }
    };
  }, [onScanSuccess]);

  const handleManualClose = () => {
    if (scannerRef.current && scannerRef.current.isScanning) {
      scannerRef.current.stop().finally(() => {
        onClose();
      });
    } else {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="bg-[#047857] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-emerald-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <h3 className="font-bold text-base">Scan Collection QR</h3>
          </div>
          <button
            type="button"
            onClick={handleManualClose}
            className="text-emerald-100 hover:text-white p-1 rounded-lg transition"
            aria-label="Close scanner"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Camera View Area */}
        <div className="p-4 bg-slate-900 flex flex-col items-center justify-center min-h-[300px] relative">
          <div
            id={regionId}
            className="w-full max-w-[280px] rounded-xl overflow-hidden shadow-inner bg-black"
          />

          {!isScanning && !error && (
            <div className="text-white text-xs flex flex-col items-center gap-2 py-8">
              <div className="w-8 h-8 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin"></div>
              <span>Requesting camera access...</span>
            </div>
          )}

          {error && (
            <div className="p-4 bg-red-900/80 border border-red-500 rounded-xl text-white text-xs max-w-xs text-center my-4">
              <svg className="w-6 h-6 mx-auto mb-2 text-red-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <p className="font-semibold mb-1">{permissionDenied ? 'Camera Permission Denied' : 'Camera Error'}</p>
              <p className="text-red-200">{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col gap-2">
          <p className="text-xs text-slate-500 text-center">
            Point camera at the QR code displayed on the donor&apos;s device.
          </p>
          <button
            type="button"
            onClick={handleManualClose}
            className="w-full py-2.5 px-4 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold text-sm rounded-xl transition"
          >
            Cancel / Enter Code Manually
          </button>
        </div>
      </div>
    </div>
  );
}
