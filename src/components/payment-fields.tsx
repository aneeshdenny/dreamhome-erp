import { methods, type PaymentInfo } from "@/lib/tracking";

export function PaymentFields({ payment }: { payment?: PaymentInfo }) {
  return (
    <>
      <label className="grid gap-2 text-sm">
        Payment method
        <select
          name="method"
          className="rounded-md border p-2"
          defaultValue={payment?.method ?? ""}
        >
          <option value="">Unspecified</option>
          {Object.entries(methods).map(([key, title]) => (
            <option key={key} value={key}>
              {title}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-2 text-sm">
        Transaction reference
        <input
          name="reference"
          defaultValue={payment?.reference ?? ""}
          maxLength={120}
          className="rounded-md border p-2"
          placeholder="UTR, cheque or receipt number"
        />
      </label>
    </>
  );
}

export function PaymentLabel({ payment }: { payment: PaymentInfo }) {
  return (
    <span className="break-all text-sm text-zinc-600">
      {payment.method ? methods[payment.method] : "Unspecified"}
      {payment.reference ? " · " + payment.reference : ""}
    </span>
  );
}
