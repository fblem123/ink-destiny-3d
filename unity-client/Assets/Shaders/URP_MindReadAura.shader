Shader "InkDestiny/URP/MindReadAura"
{
    Properties
    {
        _TintColor ("Jade Cyan Color", Color) = (0.37, 0.92, 0.83, 1)
        _Opacity ("Opacity", Range(0, 1)) = 0
        _SpinSpeed ("Spin Speed", Range(-3, 3)) = 0.65
    }

    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent" }
        Blend SrcAlpha One
        ZWrite Off
        Cull Off

        Pass
        {
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            CBUFFER_START(UnityPerMaterial)
                half4 _TintColor;
                float _Opacity;
                float _SpinSpeed;
            CBUFFER_END

            struct Attributes
            {
                float4 positionOS : POSITION;
                float2 uv : TEXCOORD0;
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float2 uv : TEXCOORD0;
            };

            Varyings vert(Attributes IN)
            {
                Varyings OUT;
                OUT.positionCS = TransformObjectToHClip(IN.positionOS.xyz);
                OUT.uv = IN.uv * 2.0 - 1.0;
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                float r = length(IN.uv);
                float a = atan2(IN.uv.y, IN.uv.x) + _Time.y * _SpinSpeed;

                // Dual concentric rings + 8-petal procedural lotus rune (zero texture downloads)
                float outerRing = smoothstep(0.035, 0.0, abs(r - 0.88));
                float innerRing = smoothstep(0.025, 0.0, abs(r - 0.68));
                float lotusWave = 0.78 + 0.1 * sin(a * 8.0);
                float lotusPetal = smoothstep(0.024, 0.0, abs(r - lotusWave));
                float pulse = 0.78 + 0.22 * sin(_Time.y * 3.0);

                float mask = saturate(outerRing + innerRing * 0.75 + lotusPetal * 0.85) * step(r, 0.98);
                return half4(_TintColor.rgb, mask * _Opacity * pulse);
            }
            ENDHLSL
        }
    }
}
