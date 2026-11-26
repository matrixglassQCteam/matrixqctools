import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { useNavigate } from "react-router-dom";
import {
  getMeasurementDraftStorageKey,
  getMeasurementSetRoute,
  parseMeasurementQrText,
} from "../../lib/measurementQr";

export default function MeasurementQrScanner() {
  const navigate = useNavigate();
  const [isScanning, setIsScanning] = useState(false);
  const [scannedMeasurement, setScannedMeasurement] = useState(null);
  const [error, setError] = useState("");
  const lastScannedText = useRef("");

  useEffect(() => {
    if (!isScanning) return undefined;

    let stopAfterStart = false;
    const scanner = new Html5Qrcode("settings-measurement-qr-reader");
    const onScanSuccess = (decodedText) => {
      if (decodedText === lastScannedText.current) return;
      lastScannedText.current = decodedText;

      try {
        setScannedMeasurement(parseMeasurementQrText(decodedText));
        setError("");
        setIsScanning(false);
      } catch (scanError) {
        setError(
          scanError instanceof Error
            ? scanError.message
            : "Could not read this measurement QR code.",
        );
      }
    };

    scanner
      .start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        onScanSuccess,
        () => {},
      )
      .then(() => {
        if (stopAfterStart) {
          return scanner.stop().then(() => scanner.clear());
        }
      })
      .catch((scannerError) => {
        if (stopAfterStart) return;
        scanner.clear();
        setError(
          scannerError instanceof Error
            ? scannerError.message
            : "Could not start the QR scanner. Check camera permission and try again.",
        );
        setIsScanning(false);
      });

    return () => {
      stopAfterStart = true;
      if (!scanner.isScanning) return;
      scanner
        .stop()
        .then(() => scanner.clear())
        .catch((stopError) => {
          console.error("Could not stop the QR scanner:", stopError);
        });
    };
  }, [isScanning]);

  function loadScannedMeasurement() {
    if (!scannedMeasurement) return;

    const { category, values } = scannedMeasurement;
    const routeCategory = category === "cp" ? "rg" : category;

    try {
      const draftKey = getMeasurementDraftStorageKey(category);
      localStorage.setItem(
        draftKey,
        JSON.stringify(
          category === "dgu" ? { ...values, __matrixQcQrImported: true } : values,
        ),
      );
      localStorage.removeItem(`${routeCategory}-load-data`);
      navigate(getMeasurementSetRoute(category));
    } catch (storageError) {
      setError(
        storageError instanceof Error
          ? storageError.message
          : "Could not load measurement values into the form.",
      );
    }
  }

  return (
    <section className="settings-qr" aria-labelledby="settings-qr-title">
      <h2 className="settings-account__title" id="settings-qr-title">Transfer readings</h2>
      <p className="settings-account__message">
        Scan a measurement QR code to load its values into the matching set form.
        Camera access requires permission and a secure connection.
      </p>

      {scannedMeasurement ? (
        <div className="settings-qr__preview">
          <p>
            Reading found: <strong>{scannedMeasurement.category.toUpperCase()}</strong>
          </p>
          <p className="settings-qr__warning">
            Loading this reading replaces unsaved values in that form.
          </p>
          <div className="settings-qr__actions">
            <button className="settings-login__submit" type="button" onClick={loadScannedMeasurement}>
              Load into form
            </button>
            <button
              className="settings-qr__secondary"
              type="button"
              onClick={() => {
                setScannedMeasurement(null);
                setError("");
                lastScannedText.current = "";
                setIsScanning(true);
              }}
            >
              Scan another
            </button>
          </div>
        </div>
      ) : isScanning ? (
        <>
          <div id="settings-measurement-qr-reader" className="settings-qr__reader" />
          <button
            className="settings-qr__secondary"
            type="button"
            onClick={() => setIsScanning(false)}
          >
            Stop scanner
          </button>
        </>
      ) : (
        <button
          className="settings-login__submit settings-qr__start"
          type="button"
          onClick={() => {
            setError("");
            lastScannedText.current = "";
            setIsScanning(true);
          }}
        >
          Start scanner
        </button>
      )}

      {error && <p className="settings-account__error" role="alert">{error}</p>}
    </section>
  );
}
