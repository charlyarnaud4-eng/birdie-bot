const { 
    Client, 
    GatewayIntentBits, 
    SlashCommandBuilder, 
    REST, 
    Routes, 
    PermissionsBitField,
    EmbedBuilder
} = require('discord.js');

const fs = require('fs');
const crypto = require('crypto');

/* ================= CONFIG ================= */

const TOKEN = "MTQ3MjI2NDcxMzA5Mjk5MzAzNQ.Gpk5zu.Zah16ZYjUgYSLCH6fOLRtU_i0W22LbSDZt7de4";
const CLIENT_ID = "1472264713092993035";
const GUILD_ID = "1230146497086226473";
/* 🔐 MET TON ID DISCORD ICI (owner seulement) */
const OWNER_ID = "1166361925765038100";


/* ================= CLIENT ================= */

const client = new Client({
    intents: [GatewayIntentBits.Guilds]
});

/* ================= READY ================= */

client.once("clientReady", () => {
    console.log(`✅ ${client.user.tag} est en ligne !`);

    client.user.setPresence({
        activities: [{ name: "BIRDIE License System 🔑" }],
        status: "online"
    });
});

/* ================= FUNCTIONS ================= */

function generateKey(version) {
    const random = crypto.randomBytes(6)
        .toString('hex')
        .toUpperCase()
        .match(/.{1,4}/g)
        .join('-');

    return `BIRDIE-${version.toUpperCase()}-${random}`;
}

function getExpiration(duration) {
    const now = new Date();

    if (duration === "1day") now.setDate(now.getDate() + 1);
    if (duration === "1week") now.setDate(now.getDate() + 7);
    if (duration === "1month") now.setMonth(now.getMonth() + 1);
    if (duration === "lifetime") return null;

    return now;
}

function getRemainingTime(date) {
    if (!date) return "Lifetime";

    const diff = new Date(date) - new Date();
    if (diff <= 0) return "Expired";

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);

    return `${days}d ${hours}h remaining`;
}

function loadKeys() {
    if (!fs.existsSync("keys.json")) return {};
    return JSON.parse(fs.readFileSync("keys.json"));
}

function saveKeys(keys) {
    fs.writeFileSync("keys.json", JSON.stringify(keys, null, 4));
}

/* ================= COMMANDES ================= */

const commands = [
    new SlashCommandBuilder()
        .setName("gen")
        .setDescription("Generate a key")
        .addStringOption(option =>
            option.setName("duration")
                .setDescription("Duration")
                .setRequired(true)
                .addChoices(
                    { name: "1 Day", value: "1day" },
                    { name: "1 Week", value: "1week" },
                    { name: "1 Month", value: "1month" },
                    { name: "Lifetime", value: "lifetime" }
                )
        )
        .addStringOption(option =>
            option.setName("version")
                .setDescription("Version")
                .setRequired(true)
                .addChoices(
                    { name: "Public", value: "public" },
                    { name: "Private", value: "private" }
                )
        ),

    new SlashCommandBuilder()
        .setName("redeem")
        .setDescription("Redeem a key")
        .addStringOption(option =>
            option.setName("key")
                .setDescription("Enter your key")
                .setRequired(true)
        ),

    new SlashCommandBuilder()
        .setName("deletekey")
        .setDescription("Delete a key")
        .addStringOption(option =>
            option.setName("key")
                .setDescription("Key to delete")
                .setRequired(true)
        )
].map(cmd => cmd.toJSON());

const rest = new REST({ version: "10" }).setToken(TOKEN);

(async () => {
    await rest.put(
        Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
        { body: commands }
    );
})();

/* ================= INTERACTION ================= */

client.on("interactionCreate", async interaction => {
    if (!interaction.isChatInputCommand()) return;

    const keys = loadKeys();

    /* ===== GEN ===== */
    if (interaction.commandName === "gen") {

        if (interaction.user.id !== OWNER_ID)
            return interaction.reply({ content: "❌ Owner only." });

        const duration = interaction.options.getString("duration");
        const version = interaction.options.getString("version");

        const key = generateKey(version);
        const expiresAt = getExpiration(duration);

        keys[key] = {
            version,
            duration,
            expiresAt,
            used: false
        };

        saveKeys(keys);

        const embed = new EmbedBuilder()
            .setColor("#2ecc71")
            .setTitle("🎉 BIRDIE License Generated")
            .addFields(
                { name: "🔑 Key", value: `\`${key}\`` },
                { name: "📦 Version", value: version.toUpperCase() },
                { name: "⏳ Duration", value: duration }
            )
            .setTimestamp();

        return interaction.reply({ embeds: [embed] });
    }

    /* ===== REDEEM ===== */
    if (interaction.commandName === "redeem") {

        const key = interaction.options.getString("key");

        if (!keys[key])
            return interaction.reply({ content: "❌ Invalid key.", ephemeral: true });

        if (keys[key].used)
            return interaction.reply({ content: "❌ Key already used.", ephemeral: true });

        const remaining = getRemainingTime(keys[key].expiresAt);

        keys[key].used = true;
        saveKeys(keys);

        return interaction.reply({
            content: `✅ Key redeemed!\n⏳ ${remaining}`,
            ephemeral: true
        });
    }

    /* ===== DELETE KEY ===== */
    if (interaction.commandName === "deletekey") {

        if (interaction.user.id !== OWNER_ID)
            return interaction.reply({ content: "❌ Owner only." });

        const key = interaction.options.getString("key");

        if (!keys[key])
            return interaction.reply({ content: "❌ Key not found." });

        delete keys[key];
        saveKeys(keys);

        return interaction.reply({ content: `🗑 Key deleted: ${key}` });
    }
});

client.login(TOKEN);
