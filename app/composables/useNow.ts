import type { Dayjs } from "dayjs";

/** Current time, ticking every second. Null until mounted to avoid SSR drift. */
export const useNow = () => {
  const dayjs = useDayjs();
  const now = shallowRef<Dayjs | null>(null);
  let timer: ReturnType<typeof setInterval> | null = null;

  onMounted(() => {
    now.value = dayjs();
    timer = setInterval(() => {
      now.value = dayjs();
    }, 1000);
  });

  onBeforeUnmount(() => {
    if (timer) clearInterval(timer);
  });

  return now;
};
