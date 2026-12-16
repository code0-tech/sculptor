"use client";

import React from "react";
import {Turnstile} from "@marsidev/react-turnstile";
import {CaptchaProviderBasic} from "@code0-tech/sagittarius-graphql-types";
import {Button, Text} from "@code0-tech/pictor";
import type {CaptchaLookupStatus} from "@edition/user/hooks/User.captcha.hook";

export interface UserCaptchaComponentProps {
    provider: CaptchaProviderBasic | null
    resetKey: number
    onTokenChange: (token: string | null) => void
    status?: CaptchaLookupStatus
    onRetry?: () => void
}

export const UserCaptchaComponent: React.FC<UserCaptchaComponentProps> = (props) => {

    const {provider, resetKey, onTokenChange, status = "ready", onRetry} = props

    const handleSuccess = React.useCallback((token: string) => onTokenChange(token), [onTokenChange])
    const handleReset = React.useCallback(() => onTokenChange(null), [onTokenChange])

    if (status === "error") {
        return <div style={{marginBottom: "1.3rem"}}>
            <Text display={"block"} hierarchy={"tertiary"} size={"md"} mb={0.7}>
                Security settings could not be loaded.
            </Text>
            {onRetry ? (
                <Button data-qa-selector={"auth-captcha-retry"} w={"100%"} onClick={onRetry}>
                    Retry
                </Button>
            ) : null}
        </div>
    }

    if (status === "loading") return null

    if (provider?.cloudflareTurnstile?.sitekey) {
        return <div style={{marginBottom: "1.3rem"}}>
            <Turnstile key={resetKey}
                       siteKey={provider.cloudflareTurnstile.sitekey}
                       options={{theme: "dark", size: "flexible"}}
                       onSuccess={handleSuccess}
                       onExpire={handleReset}
                       onError={handleReset}/>
        </div>
    }

    return null
}
