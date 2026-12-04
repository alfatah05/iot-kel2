import mqtt from 'mqtt';
import { handleMessage, subscriptionTopics, topicFor } from './topics.js';

/**
 * Jembatan server ↔ broker MQTT.
 * - subscribe telemetry/status/ack/config semua node
 * - publish cmd (QoS1) dan config (QoS1, retained)
 */
export function createMqttBridge({ config, registry, log }) {
  const base = config.mqtt.baseTopic;

  const client = mqtt.connect(config.mqtt.url, {
    username: config.mqtt.username,
    password: config.mqtt.password,
    clientId: 'iot-backend',
    clean: true,
    reconnectPeriod: 3000,
    connectTimeout: 10_000,
  });

  client.on('connect', () => {
    log.info({ url: config.mqtt.url }, 'mqtt connected');
    client.subscribe(subscriptionTopics(base), { qos: 1 }, (err, granted) => {
      if (err) log.error({ err }, 'mqtt subscribe failed');
      else log.info({ topics: granted?.map((g) => g.topic) }, 'mqtt subscribed');
    });
  });
  client.on('reconnect', () => log.warn('mqtt reconnecting'));
  client.on('close', () => log.warn('mqtt connection closed'));
  client.on('error', (err) => log.error({ err: err.message }, 'mqtt error'));

  client.on('message', (topic, payload) => {
    try {
      const r = handleMessage({ topic, payload, base, registry, log });
      if (r.startsWith('ignored')) log.debug({ topic, r }, 'mqtt message ignored');
    } catch (err) {
      log.error({ err, topic }, 'mqtt message handler crashed');
    }
  });

  function publish(nodeId, kind, message, { retain = false } = {}) {
    return new Promise((resolve, reject) => {
      if (!client.connected) return reject(new Error('mqtt_disconnected'));
      client.publish(
        topicFor(base, nodeId, kind),
        JSON.stringify(message),
        { qos: 1, retain },
        (err) => (err ? reject(err) : resolve()),
      );
    });
  }

  return {
    isConnected: () => client.connected,
    publishCmd: (nodeId, cmd) => publish(nodeId, 'cmd', cmd),
    publishConfig: (nodeId, cfg) => publish(nodeId, 'config', cfg, { retain: true }),
    close: () => new Promise((resolve) => client.end(false, {}, resolve)),
  };
}
