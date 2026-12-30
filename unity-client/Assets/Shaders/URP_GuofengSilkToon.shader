Shader "InkDestiny/URP/GuofengSilkToon"
{
    Properties
    {
        _BaseColor ("Base Silk Color", Color) = (0.14, 0.18, 0.28, 1)
        _ShadowColor ("Ink Shadow Tint", Color) = (0.05, 0.07, 0.12, 1)
        _RimColor ("Silk Rim Color", Color) = (0.92, 0.78, 0.51, 1)
        _MindRimColor ("Mind-Read Jade Rim", Color) = (0.37, 0.92, 0.83, 1)
        _MindReadAmount ("Mind-Read Intensity", Range(0, 1)) = 0
        _RimPower ("Rim Power", Range(1.5, 6.0)) = 3.2
    }

    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry" }

        Pass
        {
            Name "ForwardLit"
            Tags { "LightMode"="UniversalForward" }

            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                half4 _ShadowColor;
                half4 _RimColor;
                half4 _MindRimColor;
                float _MindReadAmount;
                float _RimPower;
            CBUFFER_END

            struct Attributes
            {
                float4 positionOS : POSITION;
                float3 normalOS : NORMAL;
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float3 positionWS : TEXCOORD0;
                float3 normalWS : TEXCOORD1;
            };

            Varyings vert(Attributes IN)
            {
                Varyings OUT;
                OUT.positionWS = TransformObjectToWorld(IN.positionOS.xyz);
                OUT.normalWS = TransformObjectToWorldNormal(IN.normalOS);
                OUT.positionCS = TransformWorldToHClip(OUT.positionWS);
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                Light mainLight = GetMainLight();
                float3 n = normalize(IN.normalWS);
                float3 v = normalize(_WorldSpaceCameraPos - IN.positionWS);
                float ndotl = dot(n, normalize(mainLight.direction));

                // Soft ink-wash 2-tone cel ramp for stylized Guofeng silk aesthetics
                float lit = smoothstep(-0.12, 0.28, ndotl);
                half3 albedo = lerp(_ShadowColor.rgb, _BaseColor.rgb, lit) * (0.65 + 0.35 * mainLight.color);

                // Warm silk Fresnel + dynamic cyan-jade Mind-Read aura rim
                float rim = pow(1.0 - saturate(dot(n, v)), _RimPower);
                half3 activeRim = lerp(_RimColor.rgb * 0.42, _MindRimColor.rgb * 0.95, _MindReadAmount);
                half3 finalCol = albedo + activeRim * rim;
                return half4(finalCol, 1.0);
            }
            ENDHLSL
        }
    }
}
