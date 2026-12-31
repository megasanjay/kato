// Runs after `auth`, which handles signed-out visitors. It also runs during SSR,
// so non-admins are redirected before any admin markup is sent. The admin APIs
// still check access themselves through isAdmin.
export default defineNuxtRouteMiddleware(() => {
  const { user } = useUserSession();

  if (!user.value?.admin) {
    return navigateTo("/");
  }
});
