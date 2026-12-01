// Nuxt UI theme defaults shared across the application.
// Floating surfaces (cards, modals, popovers, tooltips) use semantic color
// tokens with a frosted treatment so they read well on top of the daily
// wallpaper in both light and dark mode.
export default defineAppConfig({
  ui: {
    colors: {
      primary: "zinc",
      secondary: "sky",
      neutral: "zinc",
    },
    button: {
      slots: {
        base: "cursor-pointer rounded-lg font-medium transition-colors",
      },
    },
    card: {
      slots: {
        root: "rounded-2xl shadow-sm backdrop-blur-xl",
        header: "px-5 py-4 sm:px-6",
        title: "text-highlighted font-semibold",
        body: "px-5 py-5 sm:px-6",
        footer: "px-5 py-4 sm:px-6",
      },
      variants: {
        variant: {
          outline: {
            root: "bg-default/85 ring ring-default divide-y divide-default",
          },
        },
      },
    },
    input: {
      slots: {
        root: "w-full",
      },
    },
    pageHeader: {
      slots: {
        root: "border-none pt-2 pb-6 sm:pb-8",
        title:
          "font-display text-2xl sm:text-3xl font-semibold tracking-tight text-highlighted",
        description: "text-base text-toned",
      },
    },
    popover: {
      slots: {
        content:
          "rounded-xl bg-default/95 ring-1 ring-default shadow-lg backdrop-blur-xl text-default",
      },
    },
    tooltip: {
      slots: {
        content:
          "bg-default/95 ring-1 ring-default text-default shadow-md backdrop-blur-xl rounded-md px-2.5 py-1",
      },
    },
    progress: {
      slots: {
        base: "relative overflow-hidden rounded-full bg-fg/15",
      },
      variants: {
        color: {
          neutral: {
            indicator: "bg-fg/70",
          },
        },
      },
    },
    // Tabs are only used on the wallpaper dashboard, so they use the wallpaper foreground color.
    tabs: {
      slots: {
        list: "border-fg/15",
        indicator: "bg-fg/70",
        trigger:
          "data-[state=inactive]:text-fg/40 hover:data-[state=inactive]:not-disabled:text-fg/70 data-[state=active]:text-fg/90 font-medium transition-colors",
        content: "focus:outline-none w-full",
      },
      variants: {
        variant: {
          link: {
            list: "border-fg/15",
          },
        },
      },
      compoundVariants: [
        {
          color: "neutral",
          variant: "link",
          class: {
            indicator: "bg-fg/70",
            trigger: "data-[state=active]:text-fg/90 focus-visible:ring-fg/30",
          },
        },
      ],
    },
    modal: {
      slots: {
        overlay:
          "fixed inset-0 bg-zinc-900/30 dark:bg-black/60 backdrop-blur-[2px]",
        content:
          "bg-default/95 backdrop-blur-xl ring-1 ring-default divide-y divide-default flex flex-col focus:outline-none",
        header:
          "flex items-center gap-1.5 px-6 py-4 min-h-(--ui-header-height)",
        body: "flex-1 px-6 py-5",
        footer: "flex items-center gap-2 px-6 py-4",
        title: "text-highlighted font-semibold",
        description: "mt-1 text-muted text-sm",
        close:
          "absolute top-3.5 end-4 text-dimmed hover:text-highlighted transition-colors",
      },
      variants: {
        transition: {
          true: {
            overlay:
              "data-[state=open]:animate-[fade-in_150ms_ease-out] data-[state=closed]:animate-[fade-out_150ms_ease-in]",
            content:
              "data-[state=open]:animate-[scale-in_150ms_ease-out] data-[state=closed]:animate-[scale-out_150ms_ease-in]",
          },
        },
        fullscreen: {
          false: {
            content: "w-[calc(100vw-2rem)] max-w-lg rounded-2xl shadow-2xl",
          },
        },
      },
    },
  },
});
