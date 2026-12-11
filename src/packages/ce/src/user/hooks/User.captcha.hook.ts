"use client";

import React from "react";
import {useService, useStore} from "@code0-tech/pictor";
import {CaptchaInput, CaptchaProviderBasic} from "@code0-tech/sagittarius-graphql-types";
import {ApplicationService} from "@edition/application/services/Application.service";

export const useUserCaptcha = () => {

    const applicationService = useService(ApplicationService)
    const applicationStore = useStore(ApplicationService)

    const [captchaToken, setCaptchaToken] = React.useState<string | null>(null)
    const [captchaResetKey, setCaptchaResetKey] = React.useState(0)

    const captchaProvider = React.useMemo<CaptchaProviderBasic | null>(
        () => {
            const provider = applicationService.get()?.captchaProvider
            return provider?.enabled ? provider : null
        },
        [applicationStore]
    )

    const captcha = React.useMemo<CaptchaInput | undefined>(
        () => {
            if (!captchaToken) return undefined
            if (captchaProvider?.cloudflareTurnstile) return {cloudflareTurnstileResponse: captchaToken}
            return undefined
        },
        [captchaProvider, captchaToken]
    )

    const captchaPending = !!captchaProvider && !captcha

    const resetCaptcha = React.useCallback(() => {
        setCaptchaToken(null)
        setCaptchaResetKey(prevState => prevState + 1)
    }, [])

    return {captchaProvider, captchaResetKey, captcha, captchaPending, setCaptchaToken, resetCaptcha}
}
