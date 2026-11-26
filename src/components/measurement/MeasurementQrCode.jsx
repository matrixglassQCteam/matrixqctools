import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  createMeasurementQrText,
  hasMeaningfulMeasurementValues,
} from "../../lib/measurementQr";
import "./style.css";

function QrContent({ category, values }) {
  if (!hasMeaningfulMeasurementValues(category, values)) {
    return <p className="measurement-qr__message">Enter measurement values to create a QR code.</p>;
  }

  let value;
  let errorMessage = "";
  try {
    value = createMeasurementQrText(category, values);
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : "Could not create QR code.";
  }

  if (errorMessage) {
    return (
      <p className="measurement-qr__message measurement-qr__message--error" role="alert">
        {errorMessage}
      </p>
    );
  }

  return (
    <div className="measurement-qr__content">
      <QRCodeSVG
        value={value}
        size={210}
        level="M"
        includeMargin
        title="Measurement transfer QR code"
      />
      <p className="measurement-qr__message">
        Scan this code from Settings on the other device.
      </p>
    </div>
  );
}

export default function MeasurementQrCode({ category, values, collapsible = false }) {
  const [isOpen, setIsOpen] = useState(false);

  if (collapsible) {
    return (
      <details
        className="measurement-qr measurement-qr--collapsible"
        onToggle={(event) => setIsOpen(event.currentTarget.open)}
      >
        <summary>Show QR code</summary>
        {isOpen && <QrContent category={category} values={values} />}
      </details>
    );
  }

  return (
    <section className="measurement-qr" aria-label="Share measurement">
      <h3 className="measurement-qr__title">Share this form</h3>
      <QrContent category={category} values={values} />
    </section>
  );
}
