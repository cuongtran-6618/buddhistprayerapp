import Ionicons from "@expo/vector-icons/Ionicons";
import { Colors } from "@/constants/colors";
import { Fonts } from "@/constants/fonts";
import { TRACKS } from "@/constants/tracks";
import { useAnalytics } from "@/hooks/use-analytics";
import { usePulsingRings } from "@/hooks/use-pulsing-rings";
import { requestNotificationPermission, scheduleReminderNotification } from "@/hooks/use-notifications";
import { useI18n } from "@/lib/i18n";
import { useRemindersStore } from "@/store/reminders-store";
import { Reminder } from "@/types/reminder";
import { LinearGradient } from "expo-linear-gradient";
import React, { useRef, useState } from "react";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

interface OnboardingScreenProps {
  onNext: () => void;
}

const RING_SIZES = [180, 160, 140];

export function OnboardingScreen({ onNext }: OnboardingScreenProps) {
  const i18n = useI18n();
  const analytics = useAnalytics();
  const addReminder = useRemindersStore((state) => state.addReminder);

  const slides = [
    { icon: "🪷", title: i18n.t("onboarding.welcome"), body: i18n.t("onboarding.description") },
    { icon: "🎵", title: i18n.t("onboarding.chantingDaily"), body: i18n.t("onboarding.chantingDailyDescription") },
    { icon: "🔔", title: i18n.t("onboarding.prayerReminders"), body: i18n.t("onboarding.prayerRemindersDescription") },
  ];
  const [step, setStep] = useState(0);
  const [animating, setAnimating] = useState(false);

  const ringAnims = usePulsingRings(RING_SIZES);

  // Icon fade/scale
  const iconOpacity = useRef(new Animated.Value(1)).current;
  const iconScale = useRef(new Animated.Value(1)).current;
  const textOpacity = useRef(new Animated.Value(1)).current;


  const transitionToStep = (newStep: number) => {
    setAnimating(true);
    Animated.parallel([
      Animated.timing(iconOpacity, { toValue: 0, duration: 150, useNativeDriver: true }),
      Animated.timing(iconScale, { toValue: 0.95, duration: 150, useNativeDriver: true }),
      Animated.timing(textOpacity, { toValue: 0, duration: 150, useNativeDriver: true }),
    ]).start(() => {
      setStep(newStep);
      setAnimating(false);
      Animated.parallel([
        Animated.timing(iconOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.timing(iconScale, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.timing(textOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    });
  };

  const goBack = () => { if (step > 0 && !animating) transitionToStep(step - 1); };

  const createDefaultReminder = async () => {
    const track = TRACKS[0];
    const reminder: Reminder = {
      id: Date.now().toString(),
      title: i18n.t("onboarding.default_reminder_title"),
      trackId: track.id,
      hour: 7,
      minute: 0,
      snoozeMinutes: 10,
      enabled: true,
      notificationId: null,
    };
    const notificationId = await scheduleReminderNotification(reminder, i18n.t(`tracks.${track.id.replace(/-/g, '_')}.title`));
    addReminder({ ...reminder, notificationId });
  };

  const advance = async () => {
    if (!isLastSlide) {
      transitionToStep(step + 1);
    } else {
      const granted = await requestNotificationPermission();
      if (granted) await createDefaultReminder();
      analytics.capture({ type: 'onboarding_completed' });
      onNext();
    }
  };

  const slide = slides[step];
  const isFirstSlide = step === 0;
  const isLastSlide = step === slides.length - 1;

  return (
    <View style={styles.container}>
      <View style={styles.atmosphereAccent} pointerEvents="none" />

      {/* Top row: back button (left) + skip button (right) */}
      <View style={styles.topRow}>
        {isFirstSlide ? (
          <View />
        ) : (
          <Pressable onPress={goBack} hitSlop={12} accessibilityRole="button" accessibilityLabel={i18n.t("a11y.back")}>
            <Ionicons name="arrow-back" size={20} color={Colors.muted} />
          </Pressable>
        )}
        {!isLastSlide && (
          <Pressable onPress={() => { analytics.capture({ type: 'onboarding_skipped', step }); onNext(); }}>
            <Text style={styles.skipText}>{i18n.t("onboarding.skip")}</Text>
          </Pressable>
        )}
      </View>

      {/* Illustration area */}
      <View style={styles.illustrationArea}>
        {/* Decorative rings */}
        <View style={styles.ringContainer}>
          {RING_SIZES.map((size, ringIndex) => (
            <Animated.View
              key={ringIndex}
              style={[
                styles.ring,
                {
                  width: size,
                  height: size,
                  borderColor: `rgba(200,135,42,${0.08 + ringIndex * 0.06})`,
                  transform: [{ scale: ringAnims[ringIndex] }],
                },
              ]}
            />
          ))}
          {/* Center circle */}
          <Animated.View
            style={[
              styles.centerCircle,
              { opacity: iconOpacity, transform: [{ scale: iconScale }] },
            ]}
          >
            <Text style={styles.slideIcon}>{slide.icon}</Text>
          </Animated.View>
        </View>

        {/* Text content */}
        <Animated.View style={[styles.textBlock, { opacity: textOpacity }]}>
          <Text style={styles.title}>{slide.title}</Text>
          <Text style={styles.body}>{slide.body}</Text>
        </Animated.View>
      </View>

      {/* Bottom section */}
      <View style={styles.bottom}>
        {/* Dot indicators */}
        <View style={styles.dots}>
          {slides.map((_slide, slideIndex) => (
            <View
              key={slideIndex}
              style={[
                styles.dot,
                {
                  width: slideIndex === step ? 28 : 8,
                  backgroundColor: slideIndex === step ? Colors.gold : Colors.border,
                },
              ]}
            />
          ))}
        </View>

        {/* CTA button */}
        <Pressable onPress={advance} style={styles.ctaWrapper}>
          <LinearGradient
            colors={[Colors.gold, Colors.red]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.ctaButton}
          >
            <Text style={styles.ctaText}>
              {isLastSlide ? i18n.t("onboarding.getStarted") : i18n.t("onboarding.next") + " →"}
            </Text>
          </LinearGradient>
        </Pressable>

      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  atmosphereAccent: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: "60%",
    opacity: 0.4,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 62,
    paddingBottom: 8,
  },
  skipText: {
    color: Colors.muted,
    fontSize: 14,
    fontFamily: Fonts.regular,
  },
  illustrationArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  ringContainer: {
    width: 200,
    height: 200,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 48,
    position: "relative",
  },
  ring: {
    position: "absolute",
    borderRadius: 999,
    borderWidth: 1,
  },
  centerCircle: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: "rgba(200,135,42,0.08)",
    borderWidth: 1,
    borderColor: "rgba(200,135,42,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  slideIcon: {
    fontSize: 48,
  },
  textBlock: {
    alignItems: "center",
  },
  title: {
    color: Colors.cream,
    fontSize: 30,
    fontFamily: Fonts.bold,
    marginBottom: 16,
    lineHeight: 39,
    textAlign: "center",
  },
  body: {
    color: Colors.creamMuted,
    fontSize: 15,
    lineHeight: 25,
    fontFamily: Fonts.regular,
    textAlign: "center",
    marginBottom: 6,
  },
  bottom: {
    paddingHorizontal: 32,
    paddingBottom: 48,
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    marginBottom: 32,
  },
  dot: {
    height: 4,
    borderRadius: 2,
  },
  ctaWrapper: {
    borderRadius: 999,
    overflow: "hidden",
    shadowColor: Colors.gold,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  ctaButton: {
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
  },
  ctaText: {
    color: Colors.cream,
    fontSize: 16,
    fontFamily: Fonts.bold,
    letterSpacing: 0.5,
  },
});
