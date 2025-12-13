const dateFormatter = new Intl.DateTimeFormat("ro-RO", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const dateTimeFormatter = new Intl.DateTimeFormat("ro-RO", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

type DateInput = string | number | Date | null | undefined;

const toValidDate = (value: DateInput) => {
  if (value == null || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const formatDate = (value: DateInput) => {
  const date = toValidDate(value);
  return date ? dateFormatter.format(date) : "-";
};

export const formatDateTime = (value: DateInput) => {
  const date = toValidDate(value);
  return date ? dateTimeFormatter.format(date) : "-";
};

export const isPast = (value: DateInput) => {
  const date = toValidDate(value);
  if (!date) return false;
  return date.getTime() < Date.now();
};

