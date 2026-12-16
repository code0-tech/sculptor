"use client";

import React from "react";
import {useService, useStore} from "@code0-tech/pictor";
import {CaptchaInput, CaptchaProviderBasic} from "@code0-tech/sagittarius-graphql-types";
import {Application, ApplicationService} from "@edition/application/services/Application.service";

export type CaptchaLookupStatus = "loading" | "ready" | "error"

export const useUserCaptcha = () => {

    const applicationService = useService(ApplicationService)
    const applicationStore = useStore(ApplicationService)

    const [captchaToken, setCaptchaToken] = React.useState<string | null>(null)
    const [captchaResetKey, setCaptchaResetKey] = React.useState(0)
    const [lookupFailed, setLookupFailed] = React.useState(false)
    const [lookupAttempt, setLookupAttempt] = React.useState(0)

    // Read the cached application without triggering the fire-and-forget query of `get()`.
    // `undefined` means the setting is not known yet, NOT that CAPTCHA is disabled.
    const application = React.useMemo(
        () => applicationService.values()[0] as Application | undefined,
        [applicationStore]
    )

    React.useEffect(() => {
        if (application) return
        let cancelled = false
        setLookupFailed(false)
        applicationService.load(lookupAttempt > 0)
            .catch(() => {
                if (!cancelled) setLookupFailed(true)
            })
        return () => {
            cancelled = true
        }
    }, [application, lookupAttempt])

    const captchaStatus: CaptchaLookupStatus = application ? "ready" : lookupFailed ? "error" : "loading"

    const captchaProvider = React.useMemo<CaptchaProviderBasic | null>(
        () => {
            const provider = application?.captchaProvider
            return provider?.enabled ? provider : null
        },
        [application]
    )

    const captcha = React.useMemo<CaptchaInput | undefined>(
        () => {
            if (!captchaToken) return undefined
            if (captchaProvider?.cloudflareTurnstile) return {cloudflareTurnstileResponse: captchaToken}
            return undefined
        },
        [captchaProvider, captchaToken]
    )

    // Block submission until the CAPTCHA setting is known and, if enabled, solved.
    const captchaPending = captchaStatus !== "ready" || (!!captchaProvider && !captcha)

    const resetCaptcha = React.useCallback(() => {
        setCaptchaToken(null)
        setCaptchaResetKey(prevState => prevState + 1)
    }, [])

    const retryCaptchaLookup = React.useCallback(() => {
        setLookupAttempt(prevState => prevState + 1)
    }, [])

    return {
        captchaProvider,
        captchaResetKey,
        captcha,
        captchaPending,
        captchaStatus,
        setCaptchaToken,
        resetCaptcha,
        retryCaptchaLookup
    }
}
