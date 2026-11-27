
const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  PermissionsBitField
} = require("discord.js");

const fs = require("fs");
const path = require("path");

const TOKEN = process.env.TOKEN;
const SERVER_NAME = "aRcheFfreemic";

if (!TOKEN) {
  console.log("TOKEN غير موجود في Environment Variables");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates
  ]
});

const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "mine.json");

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

let database = {};

if (fs.existsSync(DATA_FILE)) {
  try {
    database = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch {
    database = {};
  }
}

function saveData() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(database, null, 2));
}

function getData(guildId) {
  if (!database[guildId]) {
    database[guildId] = {
      aliases: {},
      roles: {},
      stats: {},
      voiceSessions: {},
      settings: {
        welcomeChannel: null,
        goodbyeChannel: null,
        logChannel: null,
        autoRole: null,
        levelRoles: {},
        antiSpam: true
      }
    };
  }

  const data = database[guildId];

  data.aliases ||= {};
  data.roles ||= {};
  data.stats ||= {};
  data.voiceSessions ||= {};
  data.settings ||= {};

  data.settings.welcomeChannel ??= null;
  data.settings.goodbyeChannel ??= null;
  data.settings.logChannel ??= null;
  data.settings.autoRole ??= null;
  data.settings.levelRoles ||= {};
  data.settings.antiSpam ??= true;

  return data;
}

function makeEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(0xFFFFFF)
    .setTitle(title)
    .setDescription(description)
    .setTimestamp()
    .setFooter({ text: `mine | ${SERVER_NAME}` });
}

function formatTime(ms) {
  const total = Math.floor(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;

  return `${hours} ساعة و ${minutes} دقيقة و ${seconds} ثانية`;
}

function getMemberStats(data, userId) {
  if (!data.stats[userId]) {
    data.stats[userId] = {
      messages: 0,
      voice: 0,
      level: 0,
      xp: 0
    };
  }

  const stats = data.stats[userId];
  stats.messages ??= 0;
  stats.voice ??= 0;
  stats.level ??= 0;
  stats.xp ??= 0;

  return stats;
}

function xpNeeded(level) {
  return 100 + level * 75;
}

function addMessageXP(data, userId) {
  const stats = getMemberStats(data, userId);
  const gained = Math.floor(Math.random() * 11) + 10;

  stats.xp += gained;

  let leveledUp = false;

  while (stats.xp >= xpNeeded(stats.level)) {
    stats.xp -= xpNeeded(stats.level);
    stats.level++;
    leveledUp = true;
  }

  return { stats, gained, leveledUp };
}

async function sendLog(guild, data, text) {
  const channelId = data.settings.logChannel;
  if (!channelId) return;

  const channel = guild.channels.cache.get(channelId);
  if (!channel || !channel.isTextBased()) return;

  await channel.send({
    embeds: [makeEmbed("📋 سجل الأحداث", text)]
  }).catch(() => {});
}

const commands = {
  مساعدة: "help",
  الاوامر: "help",
  توب: "top",
  حظر: "ban",
  طرد: "kick",
  اعطاء: "giverole",
  اعطاءرول: "giverole",
  شيل: "takerole",
  شيلرول: "takerole",
  اسكت: "mute",
  تكلم: "unmute",
  مسح: "clear",
  قفل: "lock",
  فتح: "unlock",
  بنق: "ping",
  معلومات: "userinfo",
  سيرفر: "server",
  صورة: "avatar",
  رتبتي: "rank",
  مستواي: "rank",
  مستوى: "rank",
  توبمستويات: "leveltop",
  نرد: "dice",
  اختار: "choose",
  قول: "say",
  ترحيب: "setwelcome",
  مغادرة: "setgoodbye",
  لوق: "setlogs",
  رتبةدخول: "setautorole",
  ازالةرتبةدخول: "removeautorole",
  رتبةمستوى: "setlevelrole",
  حماية: "antispam",
  برودكاست: "broadcast",
  تغييرامر: "rename",
  صلاحية: "setrole",
  ازالةصلاحية: "removerole",
  اسماءالاوامر: "aliases"
};

const commandDescriptions = {
  help: "عرض المساعدة",
  top: "عرض توب الشات والفويس",
  ban: "حظر عضو",
  kick: "طرد عضو",
  giverole: "إعطاء رتبة لعضو",
  takerole: "إزالة رتبة من عضو",
  mute: "إسكات عضو",
  unmute: "فك الإسكات",
  clear: "مسح الرسائل",
  lock: "قفل الروم",
  unlock: "فتح الروم",
  ping: "سرعة البوت",
  userinfo: "معلومات عضو",
  server: "معلومات السيرفر",
  avatar: "صورة عضو",
  rank: "عرض مستواك وXP",
  leveltop: "ترتيب أعلى المستويات",
  dice: "رمي النرد",
  choose: "اختيار عشوائي",
  say: "جعل البوت يرسل رسالة",
  setwelcome: "تحديد روم الترحيب",
  setgoodbye: "تحديد روم المغادرة",
  setlogs: "تحديد روم اللوق",
  setautorole: "تحديد رتبة الدخول التلقائية",
  removeautorole: "إزالة رتبة الدخول التلقائية",
  setlevelrole: "ربط رتبة بمستوى معين",
  antispam: "تشغيل أو إيقاف حماية السبام",
  broadcast: "إرسال برودكاست",
  rename: "تغيير أسماء الأوامر",
  setrole: "تحديد رتب الأوامر",
  removerole: "إزالة رتب الأوامر",
  aliases: "عرض أسماء الأوامر الحالية"
};

const publicCommands = [
  "help", "top", "ping", "userinfo", "server",
  "avatar", "aliases", "rank", "leveltop", "dice", "choose"
];

const managementCommands = [
  "rename", "setrole", "removerole",
  "setwelcome", "setgoodbye", "setlogs",
  "setautorole", "removeautorole", "setlevelrole",
  "antispam"
];

function getCommand(data, word) {
  if (!word) return null;

  const name = word.toLowerCase();

  for (const [defaultName, command] of Object.entries(commands)) {
    if (defaultName.toLowerCase() === name) return command;
  }

  for (const [command, alias] of Object.entries(data.aliases)) {
    if (alias.toLowerCase() === name) return command;
  }

  return null;
}

function getCommandName(data, command) {
  return data.aliases[command] ||
    Object.keys(commands).find(name => commands[name] === command) ||
    command;
}

function isAdmin(member) {
  return member.permissions.has(
    PermissionsBitField.Flags.Administrator
  );
}

function canUse(member, data, command) {
  if (isAdmin(member)) return true;
  if (managementCommands.includes(command)) return false;
  if (publicCommands.includes(command)) return true;

  const allowedRoles = data.roles[command] || [];

  return member.roles.cache.some(role =>
    allowedRoles.includes(role.id)
  );
}

async function getTarget(message, args) {
  const mentioned = message.mentions.members.first();
  if (mentioned) return mentioned;

  const id = args[0]?.replace(/[<@!>]/g, "");
  if (!id || !/^\d{17,20}$/.test(id)) return null;

  return message.guild.members.fetch(id).catch(() => null);
}

function parseDuration(value) {
  if (!value) return null;

  const match = value.match(/^(\d+)(s|m|h|d)$/i);
  if (!match) return null;

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();

  const multipliers = {
    s: 1000,
    m: 60000,
    h: 3600000,
    d: 86400000
  };

  const duration = amount * multipliers[unit];

  if (!Number.isFinite(duration)) return null;
  if (duration < 1000 || duration > 28 * 86400000) return null;

  return duration;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function showTop(message, data) {
  const users = Object.entries(data.stats);

  const chatTop = [...users]
    .sort((a, b) => b[1].messages - a[1].messages)
    .slice(0, 10);

  const voiceTop = users
    .map(([id, stats]) => {
      const activeStart = data.voiceSessions[id];
      const activeTime = activeStart
        ? Math.max(0, Date.now() - activeStart)
        : 0;

      return [id, (stats.voice || 0) + activeTime];
    })
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  const chatText = chatTop.length
    ? chatTop.map(([id, stats], i) =>
        `**${i + 1}.** <@${id}> — ${stats.messages} رسالة`
      ).join("\n")
    : "لا توجد بيانات حتى الآن.";

  const voiceText = voiceTop.length
    ? voiceTop.map(([id, time], i) =>
        `**${i + 1}.** <@${id}> — ${formatTime(time)}`
      ).join("\n")
    : "لا توجد بيانات حتى الآن.";

  const embed = makeEmbed("🏆 Mine Leaderboard", "ترتيب أعضاء السيرفر");

  embed.addFields(
    { name: "💬 توب الشات", value: chatText },
    { name: "🎙️ توب الفويس", value: voiceText }
  );

  await message.reply({ embeds: [embed] });
}

async function executeCommand(message, data, command, args) {
  const guild = message.guild;
  const member = message.member;

  if (!canUse(member, data, command)) {
    return message.reply({
      embeds: [
        makeEmbed(
          "❌ ليس لديك صلاحية",
          "ليس لديك رتبة تسمح لك باستخدام هذا الأمر."
        )
      ]
    });
  }

  if (command === "help") {
    const sections = [
      ["عام", ["help", "top", "ping", "userinfo", "server", "avatar", "rank", "leveltop", "dice", "choose", "say"]],
      ["إدارة", ["ban", "kick", "giverole", "takerole", "mute", "unmute", "clear", "lock", "unlock"]],
      ["إعدادات", ["broadcast", "rename", "setrole", "removerole", "setwelcome", "setgoodbye", "setlogs", "setautorole", "removeautorole", "setlevelrole", "antispam", "aliases"]]
    ];

    const embed = makeEmbed("📚 أوامر mine", "");

    for (const [title, list] of sections) {
      embed.addFields({
        name: title,
        value: list.map(key =>
          `\`${getCommandName(data, key)}\` — ${commandDescriptions[key]}`
        ).join("\n")
      });
    }

    embed.addFields({
      name: "طريقة الاستخدام",
      value: "اكتب اسم الأمر مباشرة بدون / وبدون بادئة."
    });

    return message.reply({ embeds: [embed] });
  }

  if (command === "aliases") {
    const text = Object.keys(commandDescriptions).map(key =>
      `**${getCommandName(data, key)}** — ${commandDescriptions[key]}`
    ).join("\n");

    return message.reply({
      embeds: [makeEmbed("أسماء الأوامر", text)]
    });
  }

  if (command === "ping") {
    return message.reply({
      embeds: [
        makeEmbed("🏓 Pong", `سرعة البوت: **${client.ws.ping}ms**`)
      ]
    });
  }

  if (command === "top") return showTop(message, data);

  if (command === "server") {
    const embed = makeEmbed(
      `معلومات ${SERVER_NAME}`,
      `**الأعضاء:** ${guild.memberCount}\n**الرومات:** ${guild.channels.cache.size}\n**الرولات:** ${guild.roles.cache.size}\n**معرف السيرفر:** ${guild.id}`
    );

    if (guild.iconURL()) embed.setThumbnail(guild.iconURL());

    return message.reply({ embeds: [embed] });
  }

  if (command === "userinfo") {
    const target = await getTarget(message, args) || member;

    const embed = makeEmbed(
      "معلومات العضو",
      `**الاسم:** ${target.user.tag}\n**المعرف:** ${target.id}\n**تاريخ الدخول:** <t:${Math.floor(target.joinedTimestamp / 1000)}:R>\n**عدد الرولات:** ${target.roles.cache.size - 1}`
    );

    embed.setThumbnail(target.user.displayAvatarURL());

    return message.reply({ embeds: [embed] });
  }

  if (command === "avatar") {
    const target = await getTarget(message, args) || member;
    const avatar = target.user.displayAvatarURL({
      size: 1024,
      extension: "png"
    });

    return message.reply({
      embeds: [makeEmbed("صورة العضو", "").setImage(avatar)]
    });
  }

  if (command === "rename") {
    const oldName = args[0];
    const newName = args[1];

    if (!oldName || !newName ||
        !/^[\p{L}\p{N}_-]{1,32}$/u.test(newName)) {
      return message.reply("الاستخدام: تغييرامر حظر ban");
    }

    const targetCommand = getCommand(data, oldName);

    if (!targetCommand || managementCommands.includes(targetCommand)) {
      return message.reply("الأمر غير موجود أو لا يمكن تغيير اسمه.");
    }

    const duplicate = Object.entries(commands).some(
      ([name, cmd]) =>
        name.toLowerCase() === newName.toLowerCase() ||
        (data.aliases[cmd] || "").toLowerCase() === newName.toLowerCase()
    );

    if (duplicate) return message.reply("هذا الاسم مستخدم بالفعل.");

    data.aliases[targetCommand] = newName;
    saveData();

    return message.reply(
      `✅ تم تغيير الأمر **${oldName}** إلى **${newName}**`
    );
  }

  if (command === "setrole" || command === "removerole") {
    const commandName = args[0];
    const role = message.mentions.roles.first();

    if (!commandName || !role) {
      return message.reply("مثال: صلاحية حظر @Role");
    }

    const targetCommand = getCommand(data, commandName);

    if (!targetCommand || publicCommands.includes(targetCommand) ||
        managementCommands.includes(targetCommand)) {
      return message.reply("الأمر غير موجود أو لا يحتاج صلاحية.");
    }

    data.roles[targetCommand] ||= [];

    if (command === "setrole") {
      if (data.roles[targetCommand].includes(role.id)) {
        return message.reply("هذه الرتبة مضافة مسبقًا.");
      }

      data.roles[targetCommand].push(role.id);
    } else {
      data.roles[targetCommand] =
        data.roles[targetCommand].filter(id => id !== role.id);
    }

    saveData();

    return message.reply(
      `✅ تم تحديث صلاحيات الأمر **${getCommandName(data, targetCommand)}** للرتبة ${role}`
    );
  }

  if (command === "giverole" || command === "takerole") {
    const target = await getTarget(message, args);
    const role = message.mentions.roles.first();

    if (!target || !role) {
      return message.reply("مثال: اعطاء @العضو @الرول");
    }

    const botMember = guild.members.me;

    if (role.id === guild.id || role.managed) {
      return message.reply("لا يمكن تعديل هذه الرتبة.");
    }

    if (!botMember.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
      return message.reply("البوت يحتاج صلاحية Manage Roles.");
    }

    if (role.position >= botMember.roles.highest.position ||
        !target.manageable) {
      return message.reply("تأكد أن رتبة البوت أعلى من الرتبة والعضو.");
    }

    if (command === "giverole") {
      if (target.roles.cache.has(role.id)) {
        return message.reply("العضو يملك الرتبة بالفعل.");
      }

      await target.roles.add(role, `بواسطة ${message.author.tag}`);

      return message.reply(`✅ تم إعطاء ${role} إلى ${target}`);
    }

    if (!target.roles.cache.has(role.id)) {
      return message.reply("العضو لا يملك هذه الرتبة.");
    }

    await target.roles.remove(role, `بواسطة ${message.author.tag}`);

    return message.reply(`✅ تمت إزالة ${role} من ${target}`);
  }

  if (command === "ban" || command === "kick") {
    const target = await getTarget(message, args);

    if (!target) return message.reply("حدد العضو بشكل صحيح.");
    if (target.id === message.author.id) {
      return message.reply("لا يمكنك تنفيذ الأمر على نفسك.");
    }

    if (target.roles.highest.position >= member.roles.highest.position &&
        guild.ownerId !== message.author.id) {
      return message.reply("رتبة العضو أعلى من رتبتك أو مساوية لها.");
    }

    const reason = args.slice(1).join(" ") || "بدون سبب";

    if (command === "ban") {
      if (!guild.members.me.permissions.has(
        PermissionsBitField.Flags.BanMembers
      )) return message.reply("البوت لا يملك صلاحية الحظر.");

      await target.ban({ reason });

      return message.reply(
        `🔨 تم حظر **${target.user.tag}**\nالسبب: ${reason}`
      );
    }

    if (!guild.members.me.permissions.has(
      PermissionsBitField.Flags.KickMembers
    )) return message.reply("البوت لا يملك صلاحية الطرد.");

    await target.kick(reason);

    return message.reply(
      `👢 تم طرد **${target.user.tag}**\nالسبب: ${reason}`
    );
  }

  if (command === "mute") {
    const target = await getTarget(message, args);
    const duration = parseDuration(args[1]);

    if (!target) return message.reply("حدد العضو.");
    if (!duration) {
      return message.reply("حدد المدة مثل: اسكت @user 10m");
    }

    if (!guild.members.me.permissions.has(
      PermissionsBitField.Flags.ModerateMembers
    )) return message.reply("البوت يحتاج صلاحية Moderate Members.");

    await target.timeout(duration, "تم الإسكات بواسطة mine");

    return message.reply(
      `🔇 تم إسكات ${target} لمدة ${args[1]}`
    );
  }

  if (command === "unmute") {
    const target = await getTarget(message, args);
    if (!target) return message.reply("حدد العضو.");

    await target.timeout(null, "فك الإسكات بواسطة mine");

    return message.reply(`🔊 تم فك الإسكات عن ${target}`);
  }

  if (command === "clear") {
    const amount = Number(args[0]);

    if (!Number.isInteger(amount) || amount < 1 || amount > 100) {
      return message.reply("اكتب عددًا من 1 إلى 100.");
    }

    if (!message.channel.bulkDelete) {
      return message.reply("لا يمكن مسح الرسائل في هذه القناة.");
    }

    const deleted = await message.channel.bulkDelete(amount, true);

    const reply = await message.channel.send({
      embeds: [makeEmbed("🧹 تم المسح", `تم مسح ${deleted.size} رسالة.`)]
    });

    setTimeout(() => reply.delete().catch(() => {}), 5000);
    return;
  }

  if (command === "lock" || command === "unlock") {
    await message.channel.permissionOverwrites.edit(guild.roles.everyone, {
      SendMessages: command === "unlock" ? null : false
    });

    return message.reply(
      command === "lock" ? "🔒 تم قفل الروم." : "🔓 تم فتح الروم."
    );
  }

  if (command === "rank") {
    const target = await getTarget(message, args) || member;
    const stats = getMemberStats(data, target.id);
    const needed = xpNeeded(stats.level);
    const progress = Math.min(100, Math.floor(stats.xp / needed * 100));

    return message.reply({
      embeds: [
        makeEmbed(
          `🏅 مستوى ${target.user.username}`,
          `**المستوى:** ${stats.level}\n**XP:** ${stats.xp} / ${needed}\n**التقدم:** ${progress}%\n**الرسائل:** ${stats.messages}`
        ).setThumbnail(target.user.displayAvatarURL())
      ]
    });
  }

  if (command === "leveltop") {
    const top = Object.entries(data.stats)
      .sort((a, b) =>
        (b[1].level || 0) - (a[1].level || 0) ||
        (b[1].xp || 0) - (a[1].xp || 0)
      )
      .slice(0, 10);

    const description = top.length
      ? top.map(([id, stats], i) =>
          `**${i + 1}.** <@${id}> — مستوى **${stats.level || 0}** (${stats.xp || 0} XP)`
        ).join("\n")
      : "لا توجد مستويات حتى الآن.";

    return message.reply({
      embeds: [makeEmbed("🏆 أعلى المستويات", description)]
    });
  }

  if (command === "dice") {
    return message.reply({
      embeds: [
        makeEmbed(
          "🎲 رمي النرد",
          `النتيجة: **${Math.floor(Math.random() * 6) + 1}**`
        )
      ]
    });
  }

  if (command === "choose") {
    const choices = args.join(" ")
      .split("|")
      .map(x => x.trim())
      .filter(Boolean);

    if (choices.length < 2) {
      return message.reply("مثال: اختار قهوة | شاي");
    }

    return message.reply({
      embeds: [
        makeEmbed(
          "🤔 الاختيار العشوائي",
          `اختياري هو: **${choices[Math.floor(Math.random() * choices.length)]}**`
        )
      ]
    });
  }

  if (command === "say") {
    const content = args.join(" ").trim();
    if (!content) return message.reply("اكتب النص بعد الأمر.");

    await message.delete().catch(() => {});

    return message.channel.send({
      content,
      allowedMentions: { parse: [] }
    });
  }

  if (command === "setwelcome" ||
      command === "setgoodbye" ||
      command === "setlogs") {
    const channel =
      message.mentions.channels.first() ||
      guild.channels.cache.get(args[0]);

    if (!channel || !channel.isTextBased()) {
      return message.reply("حدد روم كتابي. مثال: ترحيب #الروم");
    }

    const key = command === "setwelcome"
      ? "welcomeChannel"
      : command === "setgoodbye"
        ? "goodbyeChannel"
        : "logChannel";

    data.settings[key] = channel.id;
    saveData();

    const label = command === "setwelcome"
      ? "الترحيب"
      : command === "setgoodbye"
        ? "المغادرة"
        : "اللوق";

    return message.reply(`✅ تم تحديد روم ${label}: ${channel}`);
  }

  if (command === "setautorole") {
    const role = message.mentions.roles.first();

    if (!role || role.id === guild.id || role.managed) {
      return message.reply("مثال: رتبةدخول @Member");
    }

    if (role.position >= guild.members.me.roles.highest.position) {
      return message.reply("ارفع رتبة البوت فوق الرتبة المطلوبة.");
    }

    data.settings.autoRole = role.id;
    saveData();

    return message.reply(`✅ تم تحديد رتبة الدخول: ${role}`);
  }

  if (command === "removeautorole") {
    data.settings.autoRole = null;
    saveData();

    return message.reply("✅ تمت إزالة رتبة الدخول التلقائية.");
  }

  if (command === "setlevelrole") {
    const level = Number(args[0]);
    const role = message.mentions.roles.first();

    if (!Number.isInteger(level) || level < 1 || level > 500 || !role) {
      return message.reply("الاستخدام: رتبةمستوى 5 @Role");
    }

    if (role.id === guild.id || role.managed ||
        role.position >= guild.members.me.roles.highest.position) {
      return message.reply("تأكد من ترتيب رتب البوت.");
    }

    data.settings.levelRoles[String(level)] = role.id;
    saveData();

    return message.reply(
      `✅ عند وصول العضو للمستوى ${level} سيحصل على ${role}`
    );
  }

  if (command === "antispam") {
    const value = (args[0] || "").toLowerCase();

    if (!["تشغيل", "ايقاف", "إيقاف", "on", "off"].includes(value)) {
      return message.reply("الاستخدام: حماية تشغيل أو حماية ايقاف");
    }

    data.settings.antiSpam = ["تشغيل", "on"].includes(value);
    saveData();

    return message.reply(
      `✅ حماية السبام: ${data.settings.antiSpam ? "مفعلة" : "متوقفة"}`
    );
  }

  if (command === "broadcast") {
    const content = args.join(" ");

    if (!content) {
      return message.reply("الاستخدام: برودكاست اكتب رسالتك هنا");
    }

    const confirmation = await message.reply({
      embeds: [
        makeEmbed(
          "⚠️ تأكيد البرودكاست",
          `هل تريد إرسال الرسالة لأعضاء السيرفر بالخاص؟\n\n**الرسالة:**\n${content}\n\nاكتب **تأكيد** خلال 30 ثانية أو **إلغاء**.`
        )
      ]
    });

    const collected = await message.channel.awaitMessages({
      filter: msg =>
        msg.author.id === message.author.id &&
        ["تأكيد", "الغاء", "إلغاء"].includes(msg.content.trim()),
      max: 1,
      time: 30000
    });

    const answer = collected.first();

    if (!answer || answer.content.trim() !== "تأكيد") {
      return confirmation.edit({
        embeds: [
          makeEmbed("❌ تم إلغاء البرودكاست", "لم يتم إرسال أي رسالة.")
        ]
      });
    }

    await confirmation.edit({
      embeds: [makeEmbed("📨 جاري الإرسال", "بدأ إرسال الرسالة.")]
    });

    const members = await guild.members.fetch();

    let sent = 0;
    let failed = 0;

    for (const target of members.values()) {
      if (target.user.bot) continue;

      try {
        await target.send({
          embeds: [
            makeEmbed(`رسالة من ${SERVER_NAME}`, content)
          ]
        });
        sent++;
      } catch {
        failed++;
      }

      await sleep(1200);
    }

    return confirmation.edit({
      embeds: [
        makeEmbed(
          "✅ انتهى البرودكاست",
          `تم الإرسال: **${sent}**\nتعذر الإرسال: **${failed}**`
        )
      ]
    });
  }
}

// استقبال الرسائل والأوامر

const spamTracker = new Map();
const xpCooldowns = new Map();

client.on("messageCreate", async message => {
  if (!message.guild || message.author.bot) return;

  const data = getData(message.guild.id);
  const parts = message.content.trim().split(/\s+/);

  if (!parts[0]) return;

  const command = getCommand(data, parts[0]);

  if (command) {
    try {
      await executeCommand(message, data, command, parts.slice(1));
    } catch (error) {
      console.error("Command Error:", error);

      await message.reply(
        "❌ حدث خطأ أثناء تنفيذ الأمر. تأكد من صلاحيات البوت."
      ).catch(() => {});
    }

    return;
  }

  const stats = getMemberStats(data, message.author.id);
  stats.messages++;

  // حماية السبام: 6 رسائل خلال 7 ثوانٍ.
  if (data.settings.antiSpam && !isAdmin(message.member)) {
    const key = `${message.guild.id}:${message.author.id}`;
    const now = Date.now();

    const recent = (spamTracker.get(key) || [])
      .filter(time => now - time < 7000);

    recent.push(now);
    spamTracker.set(key, recent);

    if (recent.length >= 6) {
      spamTracker.delete(key);

      await message.delete().catch(() => {});

      if (message.member.moderatable) {
        await message.member.timeout(
          60000,
          "حماية السبام التلقائية"
        ).catch(() => {});
      }

      await message.channel.send({
        embeds: [
          makeEmbed(
            "🛡️ حماية السبام",
            `تم رصد رسائل متكررة من ${message.author}.`
          )
        ]
      }).then(m => setTimeout(() => m.delete().catch(() => {}), 7000))
        .catch(() => {});

      await sendLog(
        message.guild,
        data,
        `🛡️ رصد سبام من ${message.author.tag} في ${message.channel}`
      );

      saveData();
      return;
    }
  }

  // XP مرة كل 60 ثانية لكل عضو.
  const cooldownKey = `${message.guild.id}:${message.author.id}`;
  const last = xpCooldowns.get(cooldownKey) || 0;

  if (Date.now() - last >= 60000) {
    xpCooldowns.set(cooldownKey, Date.now());

    const result = addMessageXP(data, message.author.id);

    if (result.leveledUp) {
      await message.channel.send({
        embeds: [
          makeEmbed(
            "🎉 ارتفع مستواك!",
            `مبروك ${message.author}! وصلت إلى المستوى **${result.stats.level}**.`
          )
        ]
      }).catch(() => {});

      const roleId =
        data.settings.levelRoles?.[String(result.stats.level)];

      const role = roleId
        ? message.guild.roles.cache.get(roleId)
        : null;

      if (role &&
          role.position < message.guild.members.me.roles.highest.position &&
          message.member.manageable) {
        await message.member.roles.add(
          role,
          `وصل إلى المستوى ${result.stats.level}`
        ).catch(() => {});
      }

      await sendLog(
        message.guild,
        data,
        `🏅 ${message.author.tag} وصل إلى المستوى ${result.stats.level}`
      );
    }
  }

  saveData();
});

// متابعة الفويس

client.on("voiceStateUpdate", (oldState, newState) => {
  const guild = newState.guild || oldState.guild;
  const data = getData(guild.id);
  const userId = newState.id;

  const wasInVoice = Boolean(oldState.channelId);
  const isInVoice = Boolean(newState.channelId);

  if (wasInVoice && !isInVoice) {
    const start = data.voiceSessions[userId];

    if (start) {
      const stats = getMemberStats(data, userId);
      stats.voice += Math.max(0, Date.now() - start);
      delete data.voiceSessions[userId];
    }
  }

  if (!wasInVoice && isInVoice) {
    data.voiceSessions[userId] = Date.now();
  }

  if (oldState.channelId !== newState.channelId) {
    const from = oldState.channel?.name || "خارج الفويس";
    const to = newState.channel?.name || "خارج الفويس";

    sendLog(
      guild,
      data,
      `🎙️ تغيير فويس <@${userId}>: **${from}** ← **${to}**`
    );
  }

  saveData();
});

// الترحيب والمغادرة والرتبة التلقائية

client.on("guildMemberAdd", async member => {
  const data = getData(member.guild.id);

  const welcome = data.settings.welcomeChannel
    ? member.guild.channels.cache.get(data.settings.welcomeChannel)
    : null;

  if (welcome?.isTextBased()) {
    await welcome.send({
      embeds: [
        makeEmbed(
          "👋 عضو جديد!",
          `أهلًا ${member} في **${SERVER_NAME}**\nأنت العضو رقم **${member.guild.memberCount}**.`
        ).setThumbnail(member.user.displayAvatarURL())
      ]
    }).catch(() => {});
  }

  const role = data.settings.autoRole
    ? member.guild.roles.cache.get(data.settings.autoRole)
    : null;

  if (role &&
      role.position < member.guild.members.me.roles.highest.position &&
      member.manageable) {
    await member.roles.add(role, "رتبة دخول تلقائية").catch(() => {});
  }

  await sendLog(
    member.guild,
    data,
    `📥 دخل ${member.user.tag} السيرفر.`
  );
});

client.on("guildMemberRemove", async member => {
  const data = getData(member.guild.id);

  const goodbye = data.settings.goodbyeChannel
    ? member.guild.channels.cache.get(data.settings.goodbyeChannel)
    : null;

  if (goodbye?.isTextBased()) {
    await goodbye.send({
      embeds: [
        makeEmbed(
          "👋 غادر عضو",
          `غادر **${member.user.tag}** سيرفر **${SERVER_NAME}**.`
        )
      ]
    }).catch(() => {});
  }

  await sendLog(
    member.guild,
    data,
    `📤 غادر ${member.user.tag} السيرفر.`
  );
});

// لوق الرسائل

client.on("messageDelete", async message => {
  if (!message.guild || message.author?.bot) return;

  const data = getData(message.guild.id);
  const content = message.content
    ? message.content.slice(0, 900)
    : "محتوى غير متاح";

  await sendLog(
    message.guild,
    data,
    `🗑️ حذف رسالة\n**العضو:** ${message.author}\n**الروم:** ${message.channel}\n**المحتوى:** ${content}`
  );
});

client.on("messageUpdate", async (oldMessage, newMessage) => {
  if (!newMessage.guild ||
      newMessage.author?.bot ||
      oldMessage.content === newMessage.content) return;

  const data = getData(newMessage.guild.id);

  await sendLog(
    newMessage.guild,
    data,
    `✏️ تعديل رسالة\n**العضو:** ${newMessage.author}\n**الروم:** ${newMessage.channel}\n**قبل:** ${(oldMessage.content || "غير متاح").slice(0, 400)}\n**بعد:** ${(newMessage.content || "غير متاح").slice(0, 400)}`
  );
});

// لوق الرومات والرتب والأعضاء

client.on("channelCreate", channel => {
  if (channel.guild) {
    sendLog(
      channel.guild,
      getData(channel.guild.id),
      `➕ تم إنشاء روم: ${channel.name}`
    );
  }
});

client.on("channelDelete", channel => {
  if (channel.guild) {
    sendLog(
      channel.guild,
      getData(channel.guild.id),
      `➖ تم حذف روم: ${channel.name}`
    );
  }
});

client.on("channelUpdate", (oldChannel, newChannel) => {
  if (newChannel.guild &&
      (oldChannel.name !== newChannel.name ||
       oldChannel.parentId !== newChannel.parentId)) {
    sendLog(
      newChannel.guild,
      getData(newChannel.guild.id),
      `🔧 تم تعديل روم: **${oldChannel.name}** ← **${newChannel.name}**`
    );
  }
});

client.on("guildMemberUpdate", (oldMember, newMember) => {
  const oldRoles = oldMember.roles.cache.map(role => role.id);
  const newRoles = newMember.roles.cache.map(role => role.id);

  const added = newRoles.filter(id => !oldRoles.includes(id));
  const removed = oldRoles.filter(id => !newRoles.includes(id));

  const changes = [];

  if (oldMember.nickname !== newMember.nickname) {
    changes.push(
      `الاسم: ${oldMember.nickname || oldMember.user.username} ← ${newMember.nickname || newMember.user.username}`
    );
  }

  if (added.length) {
    changes.push(
      `رولات مضافة: ${added.map(id => `<@&${id}>`).join("، ")}`
    );
  }

  if (removed.length) {
    changes.push(
      `رولات محذوفة: ${removed.map(id => `<@&${id}>`).join("، ")}`
    );
  }

  if (changes.length) {
    sendLog(
      newMember.guild,
      getData(newMember.guild.id),
      `👤 تعديل العضو ${newMember.user.tag}\n${changes.join("\n")}`
    );
  }
});

client.on("roleCreate", role => {
  sendLog(
    role.guild,
    getData(role.guild.id),
    `➕ تم إنشاء رتبة: ${role.name}`
  );
});

client.on("roleDelete", role => {
  sendLog(
    role.guild,
    getData(role.guild.id),
    `➖ تم حذف رتبة: ${role.name}`
  );
});

client.on("roleUpdate", (oldRole, newRole) => {
  if (oldRole.name !== newRole.name ||
      oldRole.color !== newRole.color ||
      oldRole.permissions.bitfield !== newRole.permissions.bitfield) {
    sendLog(
      newRole.guild,
      getData(newRole.guild.id),
      `🔧 تم تعديل رتبة: **${oldRole.name}** ← **${newRole.name}**`
    );
  }
});

client.on("guildBanAdd", ban => {
  sendLog(
    ban.guild,
    getData(ban.guild.id),
    `🔨 تم حظر: ${ban.user.tag}`
  );
});

client.on("guildBanRemove", ban => {
  sendLog(
    ban.guild,
    getData(ban.guild.id),
    `♻️ تم فك حظر: ${ban.user.tag}`
  );
});

// تشغيل البوت

client.once("ready", () => {
  console.log("==============================");
  console.log(`✅ ${client.user.tag} is online`);
  console.log(`🏠 ${SERVER_NAME}`);
  console.log("🤖 Mine System");
  console.log("==============================");

  for (const guild of client.guilds.cache.values()) {
    const data = getData(guild.id);

    for (const voiceState of guild.voiceStates.cache.values()) {
      if (voiceState.channelId) {
        data.voiceSessions[voiceState.id] = Date.now();
      }
    }
  }

  saveData();
});

client.login(TOKEN);
