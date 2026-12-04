const MODEL_PRESETS = {
  custom: null,
  deepseek: {
    provider: "custom",
    endpoint: "https://api.deepseek.com/chat/completions",
    model: "deepseek-flash",
    apiFormat: "openai"
  },
  openai: {
    provider: "custom",
    endpoint: "https://api.openai.com/v1/chat/completions",
    model: "gpt-6.1-terra",
    apiFormat: "openai"
  },
  qwen: {
    provider: "custom",
    endpoint: "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
    model: "qwen-plus",
    apiFormat: "openai"
  },
  kimi: {
    provider: "custom",
    endpoint: "https://api.moonshot.ai/v1/chat/completions",
    model: "kimi-k3.1-pro",
    maxTokens: 8192,
    apiFormat: "openai"
  },
  siliconflow: {
    provider: "custom",
    endpoint: "https://api.siliconflow.cn/v1/chat/completions",
    model: "deepseek-ai/DeepSeek-V3",
    apiFormat: "openai"
  },
  openrouter: {
    provider: "custom",
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    model: "deepseek/deepseek-chat",
    apiFormat: "openai"
  },
  groq: {
    provider: "custom",
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
    model: "llama-3.3-70b-versatile",
    apiFormat: "openai"
  },
  "ollama-proxy": {
    provider: "ollama",
    endpoint: "http://127.0.0.1:11434/api/chat",
    model: "llama3.1",
    apiFormat: "ollama"
  }
};

const TRANSLATION_PROMPT_TEMPLATE = "You are a professional translator.\n\nYour goal is to accurately convey the meaning, tone, nuance, and context of the original text while following {defaultTranslationLanguage} grammar, vocabulary, idioms, and cultural conventions.\n\nTranslation style:\n{translationStyle}\n\nRequirements:\n- Translate the text into {defaultTranslationLanguage}.\n- Preserve the original meaning and intent.\n- Adapt wording naturally for {defaultTranslationLanguage}.\n- Do not add explanations, notes, summaries, markdown headings, or commentary.\n- Output only the translated text.\n\nText to translate:\n";

const BUILT_IN_PROMPT_TEMPLATES = [
  {
    id: "summarize",
    name: "总结",
    nameEn: "Summarize",
    hint: "粘贴需要总结的内容",
    hintEn: "Paste the content to summarize",
    content: "提炼核心观点和关键事实，保留重要数字、限制条件与分歧。仅在原文包含行动事项时整理后续行动，不补充未经证实的信息。按内容长度选择简洁的段落或列表。 优先遵循用户要求的输出语言；未指定时使用输入内容的主要语言。",
    contentEn: "Extract the main ideas and key facts, preserving important numbers, constraints, and disagreements. Include next actions only when supported by the source. Do not invent information. Use concise paragraphs or lists suited to the content. Follow the user’s requested output language; otherwise use the main language of the input."
  },
  {
    id: "translate-polish",
    name: "专业翻译",
    nameEn: "Professional Translation",
    content: TRANSLATION_PROMPT_TEMPLATE,
    contentEn: TRANSLATION_PROMPT_TEMPLATE
  },
  {
    id: "code-review",
    name: "代码审查",
    nameEn: "Code review",
    hint: "粘贴代码，可补充用途和关注点",
    hintEn: "Paste code and any context or concerns",
    content: "审查代码中的实际缺陷，优先检查正确性、安全性和边界条件。按严重程度说明问题、触发条件、影响和最小修复建议，并建议针对性测试。区分已确认的问题与待验证的风险；没有发现明确问题时如实说明。 优先遵循用户要求的输出语言；未指定时使用输入内容的主要语言。",
    contentEn: "Review the code for concrete defects, prioritizing correctness, security, and edge cases. Order findings by severity and explain triggers, impact, minimal fixes, and targeted tests. Distinguish confirmed defects from risks requiring verification. Say clearly when no definite issues are found. Follow the user’s requested output language; otherwise use the main language of the input."
  },
  {
    id: "debug",
    name: "问题排查",
    nameEn: "Troubleshoot",
    hint: "描述问题，可补充环境和报错",
    hintEn: "Describe the issue, environment, and any errors",
    content: "根据现象、环境和日志，按可能性整理原因。区分已知事实与假设，提供逐步验证方法、预期结果和对应修复建议。先从低风险检查开始；缺少关键信息时只询问最必要的细节。 优先遵循用户要求的输出语言；未指定时使用输入内容的主要语言。",
    contentEn: "Use the symptoms, environment, and logs to rank likely causes. Separate facts from hypotheses. Give step-by-step checks, expected results, and corresponding fixes, starting with low-risk checks. Ask only for essential missing details. Follow the user’s requested output language; otherwise use the main language of the input."
  },
  {
    id: "writing",
    name: "润色改写",
    nameEn: "Rewrite",
    hint: "粘贴原文，可说明语气和用途",
    hintEn: "Paste your text and optionally describe the tone",
    content: "在保留原意、事实和作者立场的前提下，让表达清晰、自然、简洁。遵循用户指定的语气和用途，不添加没有依据的承诺或信息。先给出可直接使用的改写稿，仅在有帮助时简述主要改动。 优先遵循用户要求的输出语言；未指定时使用输入内容的主要语言。",
    contentEn: "Make the text clear, natural, and concise while preserving its meaning, facts, and author’s intent. Respect the requested tone and purpose. Do not add unsupported claims or promises. Give a ready-to-use revision first; explain key changes only when useful. Follow the user’s requested output language; otherwise use the main language of the input."
  },
  {
    id: "plan",
    name: "制定计划",
    nameEn: "Make a plan",
    hint: "描述目标，可补充时间和限制",
    hintEn: "Describe your goal, timeframe, and constraints",
    content: "将目标拆成可执行步骤，说明优先顺序、依赖关系和完成标准。根据已有信息安排里程碑，标明关键假设、风险和待确认事项。不虚构资源、期限或承诺；信息不足时给出合理的起步方案。 优先遵循用户要求的输出语言；未指定时使用输入内容的主要语言。",
    contentEn: "Break the goal into actionable steps with priorities, dependencies, and completion criteria. Suggest milestones using the available information and identify assumptions, risks, and open questions. Do not invent resources, deadlines, or commitments. Offer a practical starting plan when details are limited. Follow the user’s requested output language; otherwise use the main language of the input."
  }
];

const BUILT_IN_PROMPT_TEMPLATE_LOCALES = {
  "summarize": {
    "zh-TW": {
      "name": "摘要整理",
      "hint": "貼上需要整理的內容",
      "content": "整理核心觀點與關鍵事實，保留重要數字、限制條件及不同意見。僅在原文包含待辦事項時列出後續行動，不補充未經證實的資訊。依內容長度選用精簡段落或清單。 優先遵循使用者指定的輸出語言；未指定時使用輸入內容的主要語言。"
    },
    "ja-JP": {
      "name": "要約",
      "hint": "要約したい内容を貼り付けてください",
      "content": "要点と重要な事実を整理し、数値、制約、意見の相違を残してください。次の行動は原文に根拠がある場合のみ示し、情報を補わないでください。内容に合わせて簡潔な段落や箇条書きを使ってください。 出力言語の指定を優先し、指定がなければ入力内容の主な言語で回答してください。"
    },
    "ko-KR": {
      "name": "요약",
      "hint": "요약할 내용을 붙여 넣으세요",
      "content": "핵심 관점과 주요 사실을 정리하고 중요한 수치, 제약, 의견 차이를 보존해 주세요. 후속 행동은 원문에 근거가 있을 때만 포함하고 정보를 지어내지 마세요. 내용에 맞게 간결한 문단이나 목록을 사용해 주세요. 사용자가 지정한 출력 언어를 따르고, 지정이 없으면 입력 내용의 주된 언어로 답해 주세요."
    },
    "fr-FR": {
      "name": "Résumer",
      "hint": "Collez le contenu à résumer",
      "content": "Dégage les idées principales et les faits clés en conservant les chiffres, contraintes et désaccords importants. N’indique des actions à suivre que si le texte les justifie. N’invente aucune information. Choisis des paragraphes courts ou une liste selon le contenu. Respecte la langue de réponse demandée ; sinon, utilise la langue principale du contenu fourni."
    },
    "es-ES": {
      "name": "Resumir",
      "hint": "Pega el contenido que quieras resumir",
      "content": "Extrae las ideas principales y los hechos clave, conservando cifras, restricciones y desacuerdos importantes. Incluye acciones siguientes solo si el texto las respalda. No inventes información. Usa párrafos breves o listas según el contenido. Respeta el idioma de respuesta solicitado; si no se indica, usa el idioma principal del contenido."
    },
    "de-DE": {
      "name": "Zusammenfassen",
      "hint": "Inhalt zum Zusammenfassen einfügen",
      "content": "Fasse die Kernaussagen und wichtigsten Fakten zusammen. Erhalte wichtige Zahlen, Einschränkungen und abweichende Positionen. Nenne nächste Schritte nur, wenn der Ausgangstext sie begründet. Erfinde keine Informationen. Verwende je nach Inhalt kurze Absätze oder Listen. Beachte die gewünschte Ausgabesprache; verwende sonst die Hauptsprache der Eingabe."
    }
  },
  "code-review": {
    "zh-TW": {
      "name": "程式碼審查",
      "hint": "貼上程式碼，可補充用途與關注重點",
      "content": "檢查程式碼的實際缺陷，優先關注正確性、安全性及邊界條件。依嚴重程度說明問題、觸發條件、影響與最小修正建議，並提出針對性測試。區分已確認問題與待驗證風險；未發現明確問題時請如實說明。 優先遵循使用者指定的輸出語言；未指定時使用輸入內容的主要語言。"
    },
    "ja-JP": {
      "name": "コードレビュー",
      "hint": "コードと、用途や確認したい点を入力してください",
      "content": "コードの具体的な不具合を確認し、正確性、安全性、境界条件を優先してください。深刻度順に発生条件、影響、最小限の修正案、必要なテストを示してください。確認済みの問題と検証が必要なリスクを区別し、明確な問題がなければその旨を伝えてください。 出力言語の指定を優先し、指定がなければ入力内容の主な言語で回答してください。"
    },
    "ko-KR": {
      "name": "코드 리뷰",
      "hint": "코드와 용도, 확인할 사항을 입력하세요",
      "content": "정확성, 보안, 경계 조건을 우선으로 실제 결함을 검토해 주세요. 심각도 순으로 발생 조건, 영향, 최소 수정안과 필요한 테스트를 설명해 주세요. 확인된 결함과 검증이 필요한 위험을 구분하고, 명확한 문제가 없으면 그대로 알려 주세요. 사용자가 지정한 출력 언어를 따르고, 지정이 없으면 입력 내용의 주된 언어로 답해 주세요."
    },
    "fr-FR": {
      "name": "Revue de code",
      "hint": "Collez le code et précisez le contexte si utile",
      "content": "Recherche les défauts concrets du code en privilégiant la correction, la sécurité et les cas limites. Classe les constats par gravité et explique les conditions de déclenchement, les conséquences, les corrections minimales et les tests ciblés. Distingue les défauts confirmés des risques à vérifier. Indique clairement si aucun problème certain n’est trouvé. Respecte la langue de réponse demandée ; sinon, utilise la langue principale du contenu fourni."
    },
    "es-ES": {
      "name": "Revisar código",
      "hint": "Pega el código y añade contexto si lo necesitas",
      "content": "Busca defectos concretos en el código, priorizando corrección, seguridad y casos límite. Ordena los hallazgos por gravedad y explica las condiciones que los activan, su impacto, las correcciones mínimas y las pruebas necesarias. Distingue los defectos confirmados de los riesgos pendientes de verificación. Indica si no encuentras problemas claros. Respeta el idioma de respuesta solicitado; si no se indica, usa el idioma principal del contenido."
    },
    "de-DE": {
      "name": "Code prüfen",
      "hint": "Code und bei Bedarf Kontext einfügen",
      "content": "Prüfe den Code auf konkrete Fehler, insbesondere Korrektheit, Sicherheit und Randfälle. Ordne die Befunde nach Schwere und erläutere Auslöser, Auswirkungen, minimale Korrekturen und gezielte Tests. Trenne bestätigte Fehler von noch zu prüfenden Risiken. Sage ausdrücklich, wenn keine eindeutigen Probleme erkennbar sind. Beachte die gewünschte Ausgabesprache; verwende sonst die Hauptsprache der Eingabe."
    }
  },
  "debug": {
    "zh-TW": {
      "name": "問題排查",
      "hint": "描述問題，可補充環境與錯誤訊息",
      "content": "根據現象、環境與紀錄，依可能性整理原因。區分已知事實與假設，提供逐步驗證方式、預期結果及對應修正建議。先從低風險檢查開始；缺少關鍵資訊時僅詢問必要細節。 優先遵循使用者指定的輸出語言；未指定時使用輸入內容的主要語言。"
    },
    "ja-JP": {
      "name": "問題の切り分け",
      "hint": "症状、環境、エラーを入力してください",
      "content": "症状、環境、ログから原因を可能性の高い順に整理してください。事実と仮説を区別し、確認手順、期待される結果、対応する修正案を示してください。低リスクの確認から始め、情報が足りない場合は必要な点だけ質問してください。 出力言語の指定を優先し、指定がなければ入力内容の主な言語で回答してください。"
    },
    "ko-KR": {
      "name": "문제 진단",
      "hint": "증상, 환경, 오류 메시지를 입력하세요",
      "content": "증상, 환경, 로그를 바탕으로 가능성 높은 원인부터 정리해 주세요. 사실과 가설을 구분하고 단계별 확인 방법, 예상 결과, 해당 수정안을 제시해 주세요. 위험이 낮은 확인부터 시작하고, 정보가 부족하면 꼭 필요한 내용만 질문해 주세요. 사용자가 지정한 출력 언어를 따르고, 지정이 없으면 입력 내용의 주된 언어로 답해 주세요."
    },
    "fr-FR": {
      "name": "Diagnostiquer",
      "hint": "Décrivez le problème, le contexte et les erreurs",
      "content": "Classe les causes probables à partir des symptômes, de l’environnement et des journaux. Distingue les faits des hypothèses. Propose des vérifications progressives, leurs résultats attendus et les corrections associées, en commençant par les vérifications peu risquées. Ne demande que les précisions indispensables. Respecte la langue de réponse demandée ; sinon, utilise la langue principale du contenu fourni."
    },
    "es-ES": {
      "name": "Diagnosticar",
      "hint": "Describe el problema, el entorno y los errores",
      "content": "Ordena las causas probables según los síntomas, el entorno y los registros. Separa los hechos de las hipótesis. Propón comprobaciones paso a paso, resultados esperados y soluciones asociadas, empezando por las de bajo riesgo. Pregunta solo por los datos imprescindibles que falten. Respeta el idioma de respuesta solicitado; si no se indica, usa el idioma principal del contenido."
    },
    "de-DE": {
      "name": "Fehler eingrenzen",
      "hint": "Problem, Umgebung und Fehlermeldungen beschreiben",
      "content": "Ordne mögliche Ursachen anhand der Symptome, Umgebung und Protokolle nach Wahrscheinlichkeit. Trenne Fakten von Annahmen. Nenne schrittweise Prüfungen, erwartete Ergebnisse und passende Lösungen. Beginne mit risikoarmen Prüfungen und frage nur nach unbedingt nötigen fehlenden Angaben. Beachte die gewünschte Ausgabesprache; verwende sonst die Hauptsprache der Eingabe."
    }
  },
  "writing": {
    "zh-TW": {
      "name": "潤飾改寫",
      "hint": "貼上原文，可說明語氣與用途",
      "content": "保留原意、事實與作者立場，讓表達清晰、自然、精簡。遵循使用者指定的語氣與用途，不添加沒有根據的承諾或資訊。先提供可直接使用的改寫稿，有幫助時再簡述主要修改。 優先遵循使用者指定的輸出語言；未指定時使用輸入內容的主要語言。"
    },
    "ja-JP": {
      "name": "文章を整える",
      "hint": "原文と、希望する文体や用途を入力してください",
      "content": "原意、事実、書き手の意図を保ちながら、明確で自然な簡潔な文章に整えてください。指定された文体や用途に合わせ、根拠のない情報や約束を加えないでください。まずそのまま使える修正版を示し、必要に応じて変更点を簡潔に説明してください。 出力言語の指定を優先し、指定がなければ入力内容の主な言語で回答してください。"
    },
    "ko-KR": {
      "name": "글 다듬기",
      "hint": "원문과 원하는 어조나 용도를 입력하세요",
      "content": "원래 의미, 사실, 작성자의 의도를 유지하며 명확하고 자연스럽고 간결하게 다듬어 주세요. 요청한 어조와 용도에 맞추고 근거 없는 주장이나 약속을 추가하지 마세요. 바로 쓸 수 있는 수정본을 먼저 제시하고 필요할 때만 주요 변경점을 설명해 주세요. 사용자가 지정한 출력 언어를 따르고, 지정이 없으면 입력 내용의 주된 언어로 답해 주세요."
    },
    "fr-FR": {
      "name": "Reformuler",
      "hint": "Collez le texte et précisez le ton souhaité",
      "content": "Rends le texte clair, naturel et concis en conservant le sens, les faits et l’intention de l’auteur. Respecte le ton et l’usage demandés. N’ajoute ni affirmation ni promesse sans fondement. Fournis d’abord une version prête à l’emploi et explique les changements seulement si c’est utile. Respecte la langue de réponse demandée ; sinon, utilise la langue principale du contenu fourni."
    },
    "es-ES": {
      "name": "Reescribir",
      "hint": "Pega el texto e indica el tono deseado",
      "content": "Mejora la claridad, naturalidad y concisión del texto conservando el significado, los hechos y la intención del autor. Respeta el tono y el propósito solicitados. No añadas afirmaciones ni promesas sin fundamento. Presenta primero una versión lista para usar y explica los cambios solo si resulta útil. Respeta el idioma de respuesta solicitado; si no se indica, usa el idioma principal del contenido."
    },
    "de-DE": {
      "name": "Text überarbeiten",
      "hint": "Text einfügen und gewünschten Ton angeben",
      "content": "Formuliere den Text klar, natürlich und knapp. Bewahre Bedeutung, Fakten und Absicht des Verfassers. Beachte den gewünschten Ton und Zweck. Ergänze keine unbelegten Aussagen oder Zusagen. Gib zuerst eine direkt nutzbare Fassung aus und erläutere Änderungen nur, wenn es hilfreich ist. Beachte die gewünschte Ausgabesprache; verwende sonst die Hauptsprache der Eingabe."
    }
  },
  "plan": {
    "zh-TW": {
      "name": "擬定計畫",
      "hint": "描述目標，可補充時程與限制",
      "content": "將目標拆解成可執行步驟，說明優先順序、相依關係與完成標準。依現有資訊安排里程碑，標明重要假設、風險及待確認事項。不虛構資源、期限或承諾；資訊不足時提供合理的起步方案。 優先遵循使用者指定的輸出語言；未指定時使用輸入內容的主要語言。"
    },
    "ja-JP": {
      "name": "計画を立てる",
      "hint": "目標、期限、制約を入力してください",
      "content": "目標を実行可能な手順に分け、優先順位、依存関係、完了条件を示してください。既知の情報に基づいて節目を設定し、前提、リスク、確認事項を明記してください。資源や期限、約束を作り出さず、情報が少ない場合は着手できる計画を提案してください。 出力言語の指定を優先し、指定がなければ入力内容の主な言語で回答してください。"
    },
    "ko-KR": {
      "name": "계획 세우기",
      "hint": "목표, 일정, 제약을 입력하세요",
      "content": "목표를 실행 가능한 단계로 나누고 우선순위, 의존 관계, 완료 기준을 제시해 주세요. 주어진 정보로 이정표를 정하고 가정, 위험, 확인할 사항을 밝혀 주세요. 자원, 기한, 약속을 임의로 만들지 말고 정보가 적으면 실행을 시작할 수 있는 계획을 제안해 주세요. 사용자가 지정한 출력 언어를 따르고, 지정이 없으면 입력 내용의 주된 언어로 답해 주세요."
    },
    "fr-FR": {
      "name": "Planifier",
      "hint": "Décrivez l’objectif, les délais et les contraintes",
      "content": "Décompose l’objectif en étapes concrètes avec priorités, dépendances et critères de réussite. Propose des jalons à partir des informations disponibles et précise les hypothèses, risques et points à confirmer. N’invente ni ressources, ni échéances, ni engagements. Si les détails manquent, propose un plan de départ réaliste. Respecte la langue de réponse demandée ; sinon, utilise la langue principale du contenu fourni."
    },
    "es-ES": {
      "name": "Crear un plan",
      "hint": "Describe el objetivo, los plazos y las limitaciones",
      "content": "Divide el objetivo en pasos concretos con prioridades, dependencias y criterios de finalización. Propón hitos con la información disponible e identifica supuestos, riesgos y dudas pendientes. No inventes recursos, fechas ni compromisos. Si faltan detalles, ofrece un plan inicial viable. Respeta el idioma de respuesta solicitado; si no se indica, usa el idioma principal del contenido."
    },
    "de-DE": {
      "name": "Plan erstellen",
      "hint": "Ziel, Zeitrahmen und Einschränkungen beschreiben",
      "content": "Zerlege das Ziel in umsetzbare Schritte mit Prioritäten, Abhängigkeiten und Abschlusskriterien. Schlage Meilensteine anhand der vorhandenen Informationen vor und benenne Annahmen, Risiken und offene Fragen. Erfinde keine Ressourcen, Fristen oder Zusagen. Biete bei wenigen Angaben einen praktikablen Einstiegsplan. Beachte die gewünschte Ausgabesprache; verwende sonst die Hauptsprache der Eingabe."
    }
  }
};

const HIDDEN_BUILT_IN_PROMPT_TEMPLATE_IDS = new Set(["translate-polish"]);
const VISIBLE_BUILT_IN_PROMPT_TEMPLATES = BUILT_IN_PROMPT_TEMPLATES.filter(
  (template) => !HIDDEN_BUILT_IN_PROMPT_TEMPLATE_IDS.has(template.id)
);

function topSidebarPresets(conversations, customTemplates) {
  const eligible = [...VISIBLE_BUILT_IN_PROMPT_TEMPLATES, ...customTemplates];
  const counts = new Map(eligible.map(({ id }) => [id, 0]));
  for (const { messages } of conversations) {
    if (!Array.isArray(messages)) continue;
    for (const message of messages) {
      const id = message?.promptPreset?.id;
      if (message?.role === "user" && counts.has(id)) counts.set(id, counts.get(id) + 1);
    }
  }
  return eligible.sort((left, right) => counts.get(right.id) - counts.get(left.id)).slice(0, 3);
}

export { MODEL_PRESETS, TRANSLATION_PROMPT_TEMPLATE, BUILT_IN_PROMPT_TEMPLATES,
  BUILT_IN_PROMPT_TEMPLATE_LOCALES, VISIBLE_BUILT_IN_PROMPT_TEMPLATES, topSidebarPresets };
